import { getFirebaseEmulatorConfig } from '../config/firebase-endpoints.js';
import { activeFirebaseConfig } from './firebaseClientRuntime.js';

export const firebasePhoneOtpEnabled = import.meta.env.VITE_HD_PHONE_OTP !== 'false'
  && !['preview', 'vps-staging'].includes(import.meta.env.VITE_DATA_MODE);

export function toVietnamSmsPhone(input = '') {
  const digits = String(input).replace(/[\s()+.-]/g, '');
  const local = digits.startsWith('84') ? digits.slice(2) : digits.replace(/^0/, '');
  return /^[35789]\d{8}$/.test(local) ? '+84' + local : '';
}

export function phoneOtpErrorMessage(error) {
  switch (error?.code) {
    case 'auth/invalid-verification-code': return 'Mã xác thực không đúng. Vui lòng nhập lại.';
    case 'auth/code-expired':
    case 'auth/session-expired':
    case 'SMS_PROOF_INVALID': return 'Mã xác thực đã hết hạn. Vui lòng nhận mã mới.';
    case 'auth/network-request-failed': return 'Mất kết nối. Kiểm tra Wi-Fi hoặc dữ liệu di động.';
    case 'auth/too-many-requests':
    case 'auth/quota-exceeded': return 'Đã vượt giới hạn gửi mã. Vui lòng thử lại sau.';
    case 'auth/sms-local-preview': return 'Localhost dùng để xem giao diện. Kiểm thử SMS tại bản phát hành trên miền HD Manager hoặc bằng Firebase Emulator.';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
    case 'auth/billing-not-enabled': return 'SMS chưa sẵn sàng trên môi trường này. Vui lòng liên hệ HD.';
    default: return 'Chưa xử lý được mã xác thực. Vui lòng thử lại.';
  }
}

export async function sendFirebasePhoneProof(phone, container) {
  const number = toVietnamSmsPhone(phone);
  if (!firebasePhoneOtpEnabled || !number || !container || !activeFirebaseConfig?.projectId) {
    throw Object.assign(new Error('Chưa thể gửi mã SMS.'), { code: 'auth/operation-not-allowed' });
  }
  const emulator = getFirebaseEmulatorConfig(activeFirebaseConfig.projectId);
  if (!emulator && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname) && window.location.protocol === 'http:') {
    throw Object.assign(new Error('SMS cần miền Firebase đã cho phép.'), { code: 'auth/sms-local-preview' });
  }
  const [apps, sdk] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  // The temporary Phone Auth identity has no HD Manager tenant claims.
  // Keep it separate from the Firebase instance that owns the HD session.
  const proofId = crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  const proofApp = apps.initializeApp(activeFirebaseConfig, 'hd-sms-proof-' + proofId);
  let verifier;
  let disposed = false;
  const dispose = async () => {
    if (disposed) return;
    disposed = true;
    try { verifier?.clear(); } finally { await apps.deleteApp(proofApp); }
  };
  try {
    const phoneAuth = sdk.initializeAuth(proofApp, { persistence: sdk.inMemoryPersistence });
    if (emulator) {
      sdk.connectAuthEmulator(phoneAuth, 'http://' + emulator.host + ':' + emulator.authPort, { disableWarnings: true });
      phoneAuth.settings.appVerificationDisabledForTesting = true;
    }
    verifier = new sdk.RecaptchaVerifier(phoneAuth, container, { size: 'invisible' });
    const pending = await sdk.signInWithPhoneNumber(phoneAuth, number, verifier);
    return {
      dispose,
      async confirm(code) {
        const proofUser = await pending.confirm(code);
        try { return await proofUser.user.getIdToken(); }
        finally { await dispose(); }
      },
    };
  } catch (error) {
    await dispose().catch(() => {});
    throw error;
  }
}
