const { createHash } = require('node:crypto');

const MAX_PHONE_PROOF_AGE = 5 * 60;
const phoneVerificationError = () => Object.assign(
  new Error('Xác minh SMS không hợp lệ hoặc đã hết hạn. Vui lòng nhận mã mới.'),
  { statusCode: 401, code: 'SMS_PROOF_INVALID' }
);

function normalizeVietnamSmsPhone(input = '') {
  const digits = String(input || '').replace(/[\s()+.-]/g, '');
  const local = digits.startsWith('84') ? digits.slice(2) : digits.replace(/^0/, '');
  return /^[35789]\d{8}$/.test(local) ? '+84' + local : '';
}

async function readFirebasePhoneProof({ admin, token, phone, clock = Date.now }) {
  if (typeof token !== 'string' || !token || token.length > 8192) throw phoneVerificationError();
  const expected = normalizeVietnamSmsPhone(phone);
  let verified;
  try {
    verified = await admin.auth().verifyIdToken(token, true);
  } catch {
    throw phoneVerificationError();
  }
  const now = Math.floor(clock() / 1000);
  const { uid, auth_time: authenticatedAt, phone_number: verifiedPhone, firebase } = verified;
  if (!uid || !expected || expected !== verifiedPhone || firebase?.sign_in_provider !== 'phone'
    || verified.identityId || verified.companyId || !Number.isInteger(authenticatedAt)
    || authenticatedAt > now + 10 || now - authenticatedAt > MAX_PHONE_PROOF_AGE) {
    throw phoneVerificationError();
  }
  const id = createHash('sha256').update(JSON.stringify([uid, authenticatedAt])).digest('hex');
  return { id, phone: expected, expiresAt: new Date((authenticatedAt + MAX_PHONE_PROOF_AGE) * 1000) };
}

async function consumeFirebasePhoneProof({ admin, db, token, phone, purpose }) {
  const proof = await readFirebasePhoneProof({ admin, token, phone });
  try {
    await db.collection('identity_phone_proofs').doc(proof.id).create({ purpose, expiresAt: proof.expiresAt, createdAt: new Date() });
  } catch (error) {
    if (error?.code === 6 || error?.code === 'already-exists') throw phoneVerificationError();
    throw error;
  }
  return proof.phone;
}

module.exports = { normalizeVietnamSmsPhone, readFirebasePhoneProof, consumeFirebasePhoneProof };
