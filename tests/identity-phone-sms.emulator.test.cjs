const assert = require('node:assert/strict');
const { test } = require('node:test');
const { setTimeout: wait } = require('node:timers/promises');
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { createIdentityCenter } = require('../functions/identityCenter');
const { readFirebasePhoneProof } = require('../functions/identityPhoneProof');

const projectId = 'demo-hd-auth-sms';
const emulatorHost = '127.0.0.1:9198';
const firestoreHost = '127.0.0.1:8184';
const identifier = '090' + require('node:crypto').randomInt(1000000, 9999999);
const phone = '+84' + identifier.slice(1);
const appId = 'auth-sms-test';
const device = { deviceId: 'auth-sms-test-device', platform: 'web' };
const password = 'AuthTest405';
const nextPassword = 'AuthTest406';

test('rejects non-phone, mismatched, stale and tenant-bearing Firebase proofs', async () => {
  const now = 2_000_000_000;
  const valid = { uid: 'otp-only', phone_number: phone, auth_time: now - 12, firebase: { sign_in_provider: 'phone' } };
  const read = decoded => readFirebasePhoneProof({ admin: { auth: () => ({ verifyIdToken: async (_token, checkRevoked) => {
    assert.equal(checkRevoked, true);
    return decoded;
  } }) }, token: 'fixture', phone, clock: () => now * 1000 });
  assert.equal((await read(valid)).phone, phone);
  for (const invalid of [
    { ...valid, phone_number: '+84900000138' },
    { ...valid, auth_time: now - 301 },
    { ...valid, firebase: { sign_in_provider: 'custom' } },
    { ...valid, identityId: 'business-identity' },
    { ...valid, companyId: 'other-company' },
  ]) await assert.rejects(read(invalid), { code: 'SMS_PROOF_INVALID' });
});

test('Firebase Auth and Firestore emulators enforce SMS through register, MFA and password recovery', async t => {
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, emulatorHost);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, firestoreHost);
  const requireFunctions = createRequire(resolve('functions/package.json'));
  const admin = requireFunctions('firebase-admin');
  const app = admin.initializeApp({ projectId });
  t.after(() => app.delete());
  const db = admin.firestore();
  const center = createIdentityCenter({ db, admin, getAppId: () => appId });
  const rest = async (action, body) => {
    const response = await fetch('http://' + emulatorHost + '/identitytoolkit.googleapis.com/v1/accounts:' + action + '?key=demo-app-key',
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  const codeFor = async () => {
    const result = await rest('sendVerificationCode', { phoneNumber: phone });
    assert.equal(result.status, 200, JSON.stringify(result.body.error));
    const codes = await (await fetch('http://' + emulatorHost + '/emulator/v1/projects/' + projectId + '/verificationCodes')).json();
    const latest = codes.verificationCodes.find(item => item.sessionInfo === result.body.sessionInfo);
    assert.ok(latest, 'Google generated and recorded the test verification code');
    return { sessionInfo: result.body.sessionInfo, code: latest.code };
  };
  const confirm = async code => {
    const result = await rest('signInWithPhoneNumber', code);
    assert.equal(result.status, 200, JSON.stringify(result.body.error));
    return result.body.idToken;
  };
  const registration = { companyName: 'HD SMS QA', ownerName: 'Người kiểm thử', phone: identifier, password, device, appId };
  await assert.rejects(center.registerCompany(registration), { code: 'SMS_PROOF_INVALID' });
  const first = await codeFor();
  assert.notEqual((await rest('signInWithPhoneNumber', { ...first, code: first.code === '000000' ? '999999' : '000000' })).status, 200);
  const firstToken = await confirm(first);
  const registered = await center.registerCompany({ ...registration, smsToken: firstToken });
  assert.equal(registered.success, true);
  const logged = await rest('signInWithCustomToken', { token: registered.customToken, returnSecureToken: true });
  assert.equal(logged.status, 200);
  const authorization = 'Bearer ' + logged.body.idToken;
  assert.equal((await center.phoneSecurity({ authorization })).verified, true);
  const ref = db.collection('identity_accounts').doc(registered.identityKey);
  await ref.update({ smsVerifiedPhone: admin.firestore.FieldValue.delete() });
  assert.equal((await center.phoneSecurity({ authorization })).verified, false);
  await assert.rejects(center.requestRecovery({ identifier, device, pin: '123456', biometricProof: true }), { code: 'SMS_PROOF_INVALID' });
  await assert.rejects(center.phoneSecurity({ authorization, verifyPhone: true, password, smsToken: firstToken }), { code: 'SMS_PROOF_INVALID' });
  await wait(1100);
  const verification = await confirm(await codeFor());
  const unverified = await center.requestRecovery({ identifier, device, smsToken: verification });
  assert.equal(unverified.code, 'SMS_RECOVERY_UNAVAILABLE');
  await wait(1100);
  const verifyPhoneToken = await confirm(await codeFor());
  const verified = await center.phoneSecurity({ authorization, verifyPhone: true, password, smsToken: verifyPhoneToken });
  assert.equal(verified.verified, true);
  assert.equal(verified.enabled, false);
  await assert.rejects(center.phoneSecurity({ authorization, enabled: true, password, smsToken: firstToken }), { code: 'SMS_PROOF_INVALID' });
  await wait(1100);
  const mfaToken = await confirm(await codeFor());
  assert.equal((await center.phoneSecurity({ authorization, enabled: true, password, smsToken: mfaToken })).enabled, true);
  const login = { identifier, password, appId, device };
  const challenge = await center.login(login);
  assert.equal(challenge.code, 'SMS_OTP_REQUIRED');
  assert.equal(challenge.customToken, undefined);
  await wait(1100);
  const loginToken = await confirm(await codeFor());
  assert.equal((await center.login({ ...login, smsToken: loginToken })).success, true);
  await assert.rejects(center.login({ ...login, smsToken: loginToken }), { code: 'SMS_PROOF_INVALID' });
  await wait(1100);
  const recoveryToken = await confirm(await codeFor());
  const recovery = await center.requestRecovery({ identifier, device, smsToken: recoveryToken });
  assert.equal(recovery.success, true);
  const updated = await center.completeRecovery({ resetToken: recovery.resetToken, password: nextPassword, device, identifier });
  assert.equal(updated.success, true);
  assert.equal((await center.login(login)).success, false);
  assert.equal((await center.login({ ...login, password: nextPassword })).code, 'SMS_OTP_REQUIRED');
  assert.equal((await center.completeRecovery({ resetToken: recovery.resetToken, password, device, identifier })).success, false);
});
