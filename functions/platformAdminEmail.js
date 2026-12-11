"use strict";

const crypto = require('node:crypto');
const webauthn = require('@simplewebauthn/server');

const EMAIL = 'admin@hdconnect.net';
const ORIGIN = 'https://app.hdconnect.net';
const ENROLLMENT = 'platform_admin_enrollments/hdconnect';
const PROOF_UID = 'hd_platform_email_verification';
const ADMIN_UID = 'hd_platform_email_passkey';
const CLAIM = 'hdPlatformEmailAdmin';
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const EMAIL_LIFETIME = 24 * 60 * 60 * 1000;
const CHALLENGE_LIFETIME = 5 * 60 * 1000;
const SESSION_LIFETIME = 60 * 60 * 1000;

const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const random = () => crypto.randomBytes(32).toString('base64url');
const time = value => value?.toMillis?.() ?? new Date(value).getTime();
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };

async function sendFirebaseVerification({auth, apiKey, continueUrl, fetchImpl = fetch}) {
  const origin = 'https://identitytoolkit.googleapis.com/v1/';
  const post = async (operation, data) => {
    const response = await fetchImpl(origin + operation + '?key=' + encodeURIComponent(apiKey), {
      method:'POST', headers:{'Content-Type':'application/json','X-Firebase-Locale':'vi'},
      body:JSON.stringify(data), signal:AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const code = String(result.error?.message || '').match(/^[A-Z_]{3,64}/)?.[0];
      throw new Error(code || 'EMAIL_PROVIDER_HTTP_' + response.status);
    }
    return result;
  };
  const {idToken} = await post('accounts:signInWithCustomToken', {
    token:await auth.createCustomToken(PROOF_UID), returnSecureToken:true,
  });
  if (!idToken) throw new Error('EMAIL_PROOF_TOKEN_MISSING');
  const result = await post('accounts:sendOobCode', {
    requestType:'VERIFY_EMAIL', idToken, continueUrl, canHandleCodeInApp:false,
  });
  if (result.email !== EMAIL) throw new Error('EMAIL_PROVIDER_RECIPIENT_MISMATCH');
}

function createPlatformAdminEmail({db, auth, api = webauthn, now = Date.now, origin = ORIGIN, send = sendFirebaseVerification}) {
  const enrollment = db.doc(ENROLLMENT);
  const challenges = db.collection('platform_admin_challenges');
  const audits = db.collection('platform_admin_email_audit');
  const rpID = new URL(origin).hostname;

  async function deliver() {
    const token = random();
    const generation = random();
    const request = await db.runTransaction(async tx => {
      const row = (await tx.get(enrollment)).data();
      if (row?.status !== 'requested' || row.email !== EMAIL || row.activatedAt) return null;
      if (!/^AIza[A-Za-z0-9_-]{35}$/.test(row.apiKey || '')) throw new Error('FIREBASE_EMAIL_WEB_KEY_REQUIRED');
      tx.update(enrollment, {status:'sending', generation, tokenHash:hash(token), expiresAt:new Date(now()+EMAIL_LIFETIME)});
      return row;
    });
    if (!request) return;
    let status = 'sent';
    let deliveryError = null;
    try {
      let proof;
      try { proof = await auth.getUserByEmail(EMAIL); }
      catch (error) {
        if (error.code !== 'auth/user-not-found') throw error;
        proof = await auth.createUser({uid:PROOF_UID, email:EMAIL});
      }
      if (proof.uid !== PROOF_UID || proof.email !== EMAIL || proof.disabled || proof.emailVerified) {
        throw new Error('EMAIL_PROOF_ACCOUNT_UNAVAILABLE');
      }
      await send({auth, apiKey:request.apiKey, continueUrl:origin+'/?quan-tri=1#'+token});
    } catch (error) {
      status = 'delivery-error';
      deliveryError = /^[A-Z0-9_]{3,64}$/.test(error.message) ? error.message : 'EMAIL_DELIVERY_FAILED';
    }
    await db.runTransaction(async tx => {
      const pending = (await tx.get(enrollment)).data();
      if (pending?.generation !== generation || pending.status !== 'sending') return;
      tx.update(enrollment, {status, deliveryError, deliveryCheckedAt:new Date(now())});
    });
  }

  function verifyInvite(row, token) {
    if (typeof token !== 'string' || !TOKEN.test(token) || row?.email !== EMAIL ||
        !['sending','sent','delivery-error'].includes(row.status) || row.activatedAt || !(time(row.expiresAt)>now()) ||
        !/^[a-f0-9]{64}$/.test(row.tokenHash || '') ||
        !crypto.timingSafeEqual(Buffer.from(hash(token),'hex'),Buffer.from(row.tokenHash,'hex'))) {
      fail(401,'Liên kết thiết lập không hợp lệ hoặc đã hết hạn.');
    }
  }

  async function inviteOwner(token) {
    const row = (await enrollment.get()).data();
    verifyInvite(row, token);
    const proof = await auth.getUser(PROOF_UID);
    if (proof.email !== EMAIL || !proof.emailVerified || proof.disabled) {
      fail(403,'Hãy xác minh địa chỉ email trong thư Firebase trước khi tạo passkey.');
    }
    return row;
  }

  function requireActive(row) {
    if (row?.status !== 'active' || row.email !== EMAIL || !row.credential) {
      fail(403,'Quyền quản trị nền tảng chưa được kích hoạt.');
    }
    return row;
  }

  async function throttle(ip) {
    const ref = db.collection('platform_admin_request_limits').doc(hash(ip || 'unknown'));
    await db.runTransaction(async tx => {
      const row = (await tx.get(ref)).data() || {};
      const same = now()-Number(row.start || 0)<60000;
      const count = same ? Number(row.count || 0) : 0;
      if (count>=24) fail(429,'Vui lòng thử lại sau một phút.');
      tx.set(ref, {start:same ? row.start : now(), count:count+1, expiresAt:new Date(now()+60000)});
    });
  }

  async function createChallenge(action, options, generation) {
    const challengeId = random();
    await challenges.doc(challengeId).create({action, generation, challenge:options.challenge, expiresAt:new Date(now()+CHALLENGE_LIFETIME)});
    return {success:true, challengeId, options};
  }

  function readChallenge(row, action, generation) {
    if (row?.action !== action || row.generation !== generation || !(time(row.expiresAt)>now())) {
      fail(401,'Phiên xác minh passkey đã hết hạn. Hãy thử lại.');
    }
    return row;
  }

  const session = async generation => ({success:true, customToken:await auth.createCustomToken(ADMIN_UID, {[CLAIM]:generation})});
  const audit = (tx, action) => tx.create(audits.doc(), {email:EMAIL, action, at:new Date(now())});

  async function operation(body, requestOrigin, ip) {
    if (requestOrigin !== origin) fail(403,'Hãy mở đường dẫn quản trị trên website HD Manager.');
    if (!body || typeof body !== 'object' || JSON.stringify(body).length>65536) fail(400,'Yêu cầu xác thực không hợp lệ.');
    const {action, token, challengeId, response} = body;
    if (!['setup-options','setup-verify','login-options','login-verify'].includes(action)) fail(400,'Yêu cầu xác thực không hợp lệ.');
    await throttle(ip);
    const setup = action.startsWith('setup');
    const row = setup ? await inviteOwner(token) : requireActive((await enrollment.get()).data());
    if (action === 'setup-options') {
      const options = await api.generateRegistrationOptions({
        rpName:'HD Manager', rpID, userID:new Uint8Array(Buffer.from(hash(ADMIN_UID),'hex')),
        userName:EMAIL, userDisplayName:'Quản trị nền tảng HD', attestationType:'none', timeout:60000,
        authenticatorSelection:{residentKey:'required',userVerification:'required'},
      });
      return createChallenge('setup', options, row.generation);
    }
    if (action === 'login-options') {
      const options = await api.generateAuthenticationOptions({
        rpID, userVerification:'required', timeout:60000,
        allowCredentials:[{id:row.credential.id, transports:row.credential.transports}],
      });
      return createChallenge('login', options, row.generation);
    }
    if (typeof challengeId !== 'string' || !TOKEN.test(challengeId) || !response) fail(400,'Yêu cầu xác thực không hợp lệ.');
    const challenge = challenges.doc(challengeId);
    const kind = setup ? 'setup' : 'login';
    const proof = readChallenge((await challenge.get()).data(),kind,row.generation);
    const expected = {response,expectedChallenge:proof.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true};
    let result;
    try {
      if (setup) result = await api.verifyRegistrationResponse(expected);
      else result = await api.verifyAuthenticationResponse({...expected, credential:{
        ...row.credential, publicKey:new Uint8Array(Buffer.from(row.credential.publicKey,'base64')),
      }});
    } catch { fail(401,'Không xác minh được passkey.'); }
    if (!result?.verified) fail(401,'Không xác minh được passkey.');
    await db.runTransaction(async tx => {
      const [doc, freshChallenge] = await Promise.all([tx.get(enrollment),tx.get(challenge)]);
      const current = doc.data();
      readChallenge(freshChallenge.data(),kind,current?.generation);
      if (current.generation !== row.generation) fail(401,'Phiên xác minh đã thay đổi.');
      if (setup) {
        verifyInvite(current, token);
        const saved = result.registrationInfo.credential;
        tx.update(enrollment, {status:'active',tokenHash:null,activatedAt:new Date(now()),
          credential:{id:saved.id,publicKey:Buffer.from(saved.publicKey).toString('base64'),counter:saved.counter,transports:saved.transports || []}});
        audit(tx,'activated');
      } else {
        requireActive(current);
        if (current.credential.id !== response.id || current.credential.counter !== row.credential.counter) fail(401,'Passkey đã thay đổi. Hãy thử lại.');
        tx.update(enrollment, {'credential.counter':result.authenticationInfo.newCounter,lastLoginAt:new Date(now())});
        audit(tx,'passkey-login');
      }
      tx.delete(challenge);
    });
    return session(row.generation);
  }

  async function verifyAdmin(authorization) {
    const token = String(authorization || '').replace(/^Bearer\s+/i,'').trim();
    if (!token) fail(401,'Vui lòng đăng nhập quản trị.');
    let decoded;
    try { decoded = await auth.verifyIdToken(token,true); }
    catch { fail(401,'Phiên quản trị đã hết hiệu lực.'); }
    const age = now()-Number(decoded.auth_time)*1000;
    if (decoded.uid !== ADMIN_UID || decoded.firebase?.sign_in_provider !== 'custom' ||
        !TOKEN.test(decoded[CLAIM] || '') || !(age>=-5000 && age<SESSION_LIFETIME)) {
      fail(403,'Phiên này không có quyền quản trị nền tảng.');
    }
    const [document, proof] = await Promise.all([enrollment.get(), auth.getUser(PROOF_UID).catch(() => null)]);
    const row = requireActive(document.data());
    if (proof?.email!==EMAIL || !proof.emailVerified || proof.disabled) fail(403,'Email quản trị cần được xác minh lại.');
    if (row.generation !== decoded[CLAIM]) fail(403,'Phiên quản trị đã hết hiệu lực.');
    return {identityId:ADMIN_UID, platformEmail:true};
  }

  return {deliver, operation, verifyAdmin};
}

module.exports = {EMAIL, ENROLLMENT, PROOF_UID, ADMIN_UID, createPlatformAdminEmail, sendFirebaseVerification};
