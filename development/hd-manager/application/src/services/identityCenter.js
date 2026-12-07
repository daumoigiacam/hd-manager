import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { createIdentityFetch, resolveIdentityApiBaseForPath } from './identityHttpTransport.js';
import { NativeBiometric, AccessControl } from '@capgo/capacitor-native-biometric';
import { fetchWithTimeout } from './fetchWithTimeout.js';
import { getFirebaseFunctionsOrigin } from '../config/firebase-endpoints.js';
import { getRegionalIdentityAuthUrl } from '../config/identityAuthRegion.js';

const DEVICE_KEY = 'hd-identity-device-v1';
const WEB_SECRET_PREFIX = 'hd-identity-device-secret-v1:';
const NATIVE_SECRET_PREFIX = 'hd.identity.device.v1.';
const DEVICE_ACCOUNT_INDEX_KEY = 'hd-identity-device-accounts-v2';
const BIOMETRIC_LOGIN_PROFILE_KEY = 'hd-identity-biometric-login-v1';
const BIOMETRIC_LOGIN_SUPPRESSED_KEY = 'hd-identity-biometric-login-suppressed-v1';
const IDENTITY_REQUEST_TIMEOUT_MS = 30000;
const IDENTITY_WARMUP_TIMEOUT_MS = 8000;
const IDENTITY_WARMUP_TTL_MS = 60 * 1000;
const AI_REQUEST_TIMEOUT_MS = 55000;
// Identity routes are served by Cloud Functions. Do not fall back to Firebase
// Hosting: an unknown Hosting path responds with the SPA HTML, which browsers
// surface as a CORS/network error instead of a useful authentication message.
const DEFAULT_IDENTITY_API_BASE_URL = 'https://us-central1-hd-manager-c5839.cloudfunctions.net';
const IDENTITY_FUNCTION_NAMES = {
  '/api/identity/login': 'identityLogin',
  '/api/identity/biometric-login': 'identityBiometricLogin',
  '/api/identity/attendance': 'identityAttendance',
  '/api/identity/passkey': 'identityPasskey',
  '/api/identity/register-company': 'identityRegisterCompany',
  '/api/identity/complete-setup': 'identityCompleteSetup',
  '/api/identity/request-recovery': 'identityRequestRecovery',
  '/api/identity/complete-recovery': 'identityCompleteRecovery',
  '/api/identity/owner-reset-password': 'identityOwnerResetPassword',
  '/api/identity/request-owner-reset': 'identityRequestOwnerReset',
  '/api/identity/approve-owner-reset': 'identityApproveOwnerReset',
  '/api/identity/verify-pin': 'identityVerifyPin',
  '/api/identity/devices': 'identityDevices',
  '/api/identity/revoke-devices': 'identityRevokeDevices',
  '/api/identity/logout': 'identityLogout',
  '/api/identity/audit': 'identityAudit',
  '/api/identity/delete-account': 'identityDeleteAccount',
  '/api/customer/bootstrap': 'customerPortalBootstrap',
  '/api/customer/redeem-points': 'customerRedeemPoints',
  '/api/customer/create-debt-payment': 'createCustomerDebtPaymentRequest',
  '/api/payroll/restore-period': 'restoreLockedPayrollPeriod',
  '/api/ai/generate-content': 'geminiGenerateContent',
};

let identityLoginWarmupPromise = null;
let identityLoginWarmupStartedAt = 0;
let biometricLoginInFlight = null;
const identityFetch = createIdentityFetch({
  isNative: () => Capacitor.isNativePlatform(),
  appOrigin: () => typeof window === 'undefined' ? 'https://app.hdconnect.net' : window.location.origin,
  nativeRequest: options => CapacitorHttp.request(options),
});

const getRuntimePlatform = () => {
  try {
    return Capacitor.getPlatform?.() || 'web';
  } catch {
    return 'web';
  }
};

const isNativeRuntime = () => {
  try {
    return Boolean(Capacitor.isNativePlatform?.());
  } catch {
    return false;
  }
};

const createDeviceId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `device_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
};

const readJson = (key) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeJson = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // App can continue without a persisted device label. Native storage remains available.
  }
};

const normalizeIdentityAlias = (value = '') => {
  const raw = `${value || ''}`.trim().toLowerCase();
  if (!raw) return '';
  if (/^[+\d\s().-]+$/.test(raw)) {
    let digits = raw.replace(/\D/g, '');
    if (digits.startsWith('84') && digits.length >= 11) digits = `0${digits.slice(2)}`;
    return digits ? `phone:${digits}` : '';
  }
  return `identifier:${raw}`;
};

const getRecordIdentityKeys = (record = {}) => [
  record?.id,
  record?.employeeId,
  record?.employee_id,
  record?.appUserId,
  record?.userId,
  record?.user_id,
  record?.identityId,
  record?.identityKey,
  record?.accountId,
  record?.customerId,
  record?.customer_id,
].map(value => `${value || ''}`.trim()).filter(Boolean);

const getRecordCompanyId = (record = {}) => `${
  record?.companyId || record?.company_id || record?.tenantId || record?.tenant_id || ''
}`.trim();

export const findIdentitySessionOwner = (records = [], identity = {}) => {
  const identityKeys = new Set(getRecordIdentityKeys(identity));
  const identityCompanyId = getRecordCompanyId(identity);
  const identityPhone = normalizeIdentityAlias(identity?.phone || '');

  return (Array.isArray(records) ? records : []).find(record => {
    if (!record) return false;
    const recordCompanyId = getRecordCompanyId(record);
    if (identityCompanyId && recordCompanyId && identityCompanyId !== recordCompanyId) return false;

    const hasMatchingKey = getRecordIdentityKeys(record).some(key => identityKeys.has(key));
    if (hasMatchingKey) return true;

    const recordPhone = normalizeIdentityAlias(record?.phone || record?.phoneNumber || '');
    return Boolean(identityPhone && recordPhone && identityPhone === recordPhone);
  }) || null;
};

const isExplicitlyRevokedIdentityRecord = (record = {}) => {
  const status = `${record?.status || record?.accountStatus || ''}`.trim().toLowerCase();
  return record?.isArchived === true
    || record?.disabled === true
    || ['blocked', 'disabled', 'revoked', 'suspended'].includes(status);
};

export const shouldInvalidateIdentitySession = ({
  firebaseAuthenticated = false,
  companyRecord = null,
  ownerRecord = null,
} = {}) => Boolean(
  firebaseAuthenticated
  && (isExplicitlyRevokedIdentityRecord(companyRecord) || isExplicitlyRevokedIdentityRecord(ownerRecord))
);

export const getIdentityAccountScope = (identity = {}) => {
  const identityKey = `${identity?.identityKey || ''}`.trim();
  if (identityKey) return identityKey;
  const accountType = `${identity?.accountType || identity?.role || 'account'}`.trim().toLowerCase();
  const companyId = `${identity?.companyId || ''}`.trim();
  const accountId = `${identity?.id || identity?.accountId || identity?.customerId || ''}`.trim();
  return accountId ? `${accountType}:${companyId}:${accountId}` : '';
};

export const isIdentityTenantValidationReady = ({ loadedTenantId = '', sessionTenantId = '', coreDataLoaded = false } = {}) => (
  Boolean(sessionTenantId)
  && `${loadedTenantId || ''}` === `${sessionTenantId || ''}`
  && Boolean(coreDataLoaded)
);

const getIdentityAliases = (identity = {}) => [
  identity?.phone,
  identity?.username,
  identity?.id,
  identity?.accountId,
].map(normalizeIdentityAlias).filter(Boolean);

const rememberIdentityAccountScope = (identity = {}) => {
  const accountScope = getIdentityAccountScope(identity);
  if (!accountScope || typeof window === 'undefined') return accountScope;
  const index = readJson(DEVICE_ACCOUNT_INDEX_KEY) || {};
  getIdentityAliases(identity).forEach(alias => {
    index[alias] = accountScope;
  });
  writeJson(DEVICE_ACCOUNT_INDEX_KEY, index);
  return accountScope;
};

const readBiometricLoginProfile = () => {
  if (typeof window === 'undefined' || !isNativeRuntime()) return null;
  const profile = readJson(BIOMETRIC_LOGIN_PROFILE_KEY);
  if (!profile?.enabled || !profile?.accountScope || !profile?.identifier) return null;
  if (profile.deviceId !== readJson(DEVICE_KEY)?.deviceId) return null;
  return profile;
};

const rememberBiometricLoginProfile = ({ identity = {}, identifier = '', enabled = false } = {}) => {
  if (typeof window === 'undefined' || !isNativeRuntime()) return;
  const accountScope = rememberIdentityAccountScope(identity);
  const normalizedIdentifier = `${identifier || identity?.phone || identity?.username || ''}`.trim();
  if (!enabled || !accountScope || !normalizedIdentifier) {
    window.localStorage.removeItem(BIOMETRIC_LOGIN_PROFILE_KEY);
    return;
  }
  writeJson(BIOMETRIC_LOGIN_PROFILE_KEY, {
    accountScope,
    identifier: normalizedIdentifier,
    enabled: true,
    deviceId: getIdentityDevice().deviceId,
    updatedAt: new Date().toISOString(),
  });
};

export const getBiometricAutoLoginProfile = ({ manual = false } = {}) => {
  if (typeof window === 'undefined' || !isNativeRuntime()) return null;
  if (!manual && window.sessionStorage?.getItem(BIOMETRIC_LOGIN_SUPPRESSED_KEY) === '1') return null;
  return readBiometricLoginProfile();
};

export const shouldRequireBiometricUnlock = (identity = {}) => {
  const profile = getBiometricAutoLoginProfile();
  return Boolean(profile && profile.accountScope === getIdentityAccountScope(identity));
};

export const suppressBiometricAutoLoginForSession = () => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(BIOMETRIC_LOGIN_SUPPRESSED_KEY, '1');
  } catch {
    // Explicit logout still succeeds when session storage is unavailable.
  }
};

export const clearBiometricAutoLoginSuppression = () => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(BIOMETRIC_LOGIN_SUPPRESSED_KEY);
  } catch {
    // A missing session store must not block password login.
  }
};

const resolveIdentityAccountScope = (identifier = '') => {
  if (typeof window === 'undefined') return '';
  const alias = normalizeIdentityAlias(identifier);
  if (!alias) return '';
  return `${(readJson(DEVICE_ACCOUNT_INDEX_KEY) || {})[alias] || ''}`;
};

const getIdentityApiBaseUrl = () => {
  // Identity calls must never inherit the payment API base URL. The two
  // services have different auth, routing, and deployment contracts.
  const configured = `${import.meta.env.VITE_IDENTITY_API_BASE_URL || ''}`.trim();
  if (configured) return configured.replace(/\/$/, '');
  return DEFAULT_IDENTITY_API_BASE_URL;
};

const getIdentityApiUrl = (path) => {
  if (import.meta.env.VITE_FIREBASE_EMULATORS === 'true') {
    const functionName = IDENTITY_FUNCTION_NAMES[path];
    if (!functionName) throw new Error('Unknown identity function.');
    return `${getFirebaseFunctionsOrigin(import.meta.env.VITE_FIREBASE_PROJECT_ID)}/${functionName}`;
  }
  const regionalUrl = getRegionalIdentityAuthUrl(path, import.meta.env || {});
  if (regionalUrl) return regionalUrl;
  // The approved proxy change covers Identity only. Customer/payment and AI
  // functions retain their existing Firebase routes, not the HD Platform /api/.
  const baseUrl = resolveIdentityApiBaseForPath(path, getIdentityApiBaseUrl(),
    getFirebaseFunctionsOrigin(import.meta.env.VITE_FIREBASE_PROJECT_ID || 'hd-manager-c5839'));
  if (/cloudfunctions\.net\/?$/i.test(baseUrl)) {
    const functionName = IDENTITY_FUNCTION_NAMES[path];
    if (!functionName) throw new Error('Không xác định được dịch vụ xác thực.');
    return `${baseUrl}/${functionName}`;
  }
  return `${baseUrl}${path}`;
};

export const warmIdentityLoginService = () => {
  if (typeof fetch !== 'function') return Promise.resolve(false);
  const now = Date.now();
  if (!identityLoginWarmupPromise || now - identityLoginWarmupStartedAt > IDENTITY_WARMUP_TTL_MS) {
    identityLoginWarmupStartedAt = now;
    identityLoginWarmupPromise = fetchWithTimeout(getIdentityApiUrl('/api/identity/login'), {
      method: 'OPTIONS',
      cache: 'no-store',
    }, IDENTITY_WARMUP_TIMEOUT_MS, identityFetch)
      .then(response => response.ok)
      .catch(() => false);
  }
  return identityLoginWarmupPromise;
};

const getSecretAccountSuffix = (accountScope = '') => accountScope
  ? `.${encodeURIComponent(accountScope)}`
  : '';

const getNativeSecretKey = (deviceId, accountScope = '') => `${NATIVE_SECRET_PREFIX}${deviceId}${getSecretAccountSuffix(accountScope)}`;
const getWebSecretKey = (deviceId, accountScope = '') => `${WEB_SECRET_PREFIX}${deviceId}${getSecretAccountSuffix(accountScope)}`;

export const getIdentityDevice = () => {
  const current = readJson(DEVICE_KEY) || {};
  const device = {
    deviceId: current.deviceId || createDeviceId(),
    name: current.name || `${getRuntimePlatform() === 'web' ? 'Trình duyệt' : 'HD Manager'} - ${navigator.userAgent.includes('iPhone') ? 'iPhone' : navigator.userAgent.includes('Android') ? 'Android' : 'Thiết bị'}`,
    os: current.os || navigator.platform || getRuntimePlatform(),
    platform: getRuntimePlatform(),
    appVersion: `${import.meta.env.VITE_APP_VERSION || import.meta.env.VITE_BUILD_VERSION || 'web'}`,
  };
  writeJson(DEVICE_KEY, device);
  return device;
};

export const getBiometricAvailability = async () => {
  if (!isNativeRuntime()) return { supported: false, available: false, reason: 'web' };
  try {
    const result = await NativeBiometric.isAvailable({ useFallback: false });
    return {
      supported: true,
      available: Boolean(result.isAvailable && result.strongBiometryIsAvailable),
      biometryType: result.biometryType,
      strong: Boolean(result.strongBiometryIsAvailable),
      deviceIsSecure: Boolean(result.deviceIsSecure),
      label: ({ 1: 'Vân tay', 2: 'Nhận diện khuôn mặt', 3: 'Vân tay', 4: 'Nhận diện khuôn mặt', 5: 'Mống mắt', 6: 'Vân tay / nhận diện khuôn mặt' })[result.biometryType] || 'Sinh trắc học',
    };
  } catch (error) {
    return { supported: true, available: false, reason: `${error?.message || error || 'unavailable'}` };
  }
};

export const authenticateBiometric = async (reason = 'Xác thực để tiếp tục') => {
  const availability = await getBiometricAvailability();
  if (!availability.available) return { success: false, unavailable: true, message: 'Thiết bị chưa thiết lập sinh trắc học đủ bảo mật. Vui lòng dùng mật khẩu.' };
  try {
    await NativeBiometric.verifyIdentity({
      reason,
      title: 'HD Manager',
      subtitle: 'Xác thực sinh trắc học',
      description: reason,
      maxAttempts: 3,
      useFallback: false,
    });
    return { success: true };
  } catch (error) {
    return { success: false, cancelled: [11, 15, 16, 17].includes(Number(error?.code)), message: 'Xác thực sinh trắc học không thành công. Bạn có thể thử lại hoặc dùng mật khẩu.' };
  }
};

export const storeTrustedDeviceSecret = async ({ deviceId, secret, biometricEnabled = false, accountScope = '' }) => {
  if (!deviceId || !secret) return;
  if (isNativeRuntime()) {
    await NativeBiometric.setData({
      key: getNativeSecretKey(deviceId, accountScope),
      value: secret,
      accessControl: biometricEnabled ? AccessControl.BIOMETRY_CURRENT_SET : AccessControl.NONE,
      title: 'Bảo vệ thiết bị tin cậy',
      negativeButtonText: 'Hủy',
    });
    return;
  }
  // Browser fallback keeps a per-origin opaque device secret only. It never stores
  // the password, PIN or Firebase refresh token, and is intentionally lower-assurance
  // than Android Keystore/iOS Keychain.
  window.localStorage.setItem(getWebSecretKey(deviceId, accountScope), secret);
};

export const readTrustedDeviceSecret = async ({
  deviceId,
  requireBiometric = false,
  accountScope = '',
  reason = 'Xác thực để tiếp tục',
  throwOnError = false,
}) => {
  if (!deviceId) return '';
  if (isNativeRuntime()) {
    try {
      const result = requireBiometric
        ? await NativeBiometric.getSecureData({
            key: getNativeSecretKey(deviceId, accountScope),
            reason,
            title: 'HD Manager',
            subtitle: 'Xác thực sinh trắc học',
            description: reason,
            negativeButtonText: 'Dùng mật khẩu',
          })
        : await NativeBiometric.getData({ key: getNativeSecretKey(deviceId, accountScope) });
      return `${result?.value || ''}`;
    } catch (error) {
      if (throwOnError) throw error;
      return '';
    }
  }
  return window.localStorage.getItem(getWebSecretKey(deviceId, accountScope)) || '';
};

export const removeTrustedDeviceSecret = async (deviceId, accountScope = '') => {
  if (!deviceId) return;
  if (isNativeRuntime()) {
    try {
      await NativeBiometric.deleteData({ key: getNativeSecretKey(deviceId, accountScope) });
    } catch {
      // Device revocation is already authoritative on the server.
    }
    return;
  }
  window.localStorage.removeItem(getWebSecretKey(deviceId, accountScope));
};

export const getIdentityNetworkErrorMessage = (error, path = '') => {
  const sourceMessage = `${error?.message || ''}`.toLowerCase();
  if (error?.name === 'AbortError' || /timeout|timed out/.test(sourceMessage)) {
    return 'Máy chủ tài khoản phản hồi chậm. Vui lòng kiểm tra mạng và thử lại.';
  }
  if (/failed to fetch|load failed|networkerror|network request failed/.test(sourceMessage)) {
    const target = path === '/api/identity/register-company' ? 'tạo tài khoản mới' : 'xác thực tài khoản';
    return `Không thể kết nối máy chủ để ${target}. Vui lòng kiểm tra mạng và thử lại.`;
  }
  return '';
};

const requestIdentityApi = async (path, payload = {}, { idToken = '' } = {}) => {
  let response;
  try {
    response = await fetchWithTimeout(getIdentityApiUrl(path), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify(payload),
    }, IDENTITY_REQUEST_TIMEOUT_MS, identityFetch);
  } catch (error) {
    const friendlyMessage = getIdentityNetworkErrorMessage(error, path);
    if (!friendlyMessage) throw error;
    const friendlyError = new Error(friendlyMessage);
    friendlyError.cause = error;
    throw friendlyError;
  }
  let body = {};
  try {
    body = await response.json();
  } catch {
    body = { success: false, message: path === '/api/identity/delete-account'
      ? 'Dịch vụ xóa tài khoản chưa sẵn sàng. Vui lòng thử lại sau hoặc liên hệ quản trị.'
      : 'Máy chủ xác thực trả về dữ liệu không hợp lệ.' };
  }
  if (!response.ok || body.success === false) {
    const error = new Error(body.message || 'Không thể hoàn tất yêu cầu xác thực.');
    error.statusCode = response.status;
    throw error;
  }
  return body;
};

export const requestPayrollPeriodRestore = ({ idToken, ...payload }) =>
  requestIdentityApi('/api/payroll/restore-period', payload, { idToken });

const rememberIdentitySessionAccount = (result = {}) => rememberIdentityAccountScope({
  ...(result.identity || {}),
  identityKey: result.identityKey || result.identity?.identityKey || '',
});

export const identityLogin = async ({ identifier, password, appId }) => {
  const result = await requestIdentityApi('/api/identity/login', {
    identifier,
    password,
    appId,
    device: getIdentityDevice(),
  });
  rememberIdentitySessionAccount(result);
  // A server account flag cannot enroll this installation. Only a successful
  // protected credential write may create the local auto-login profile.
  const profile = readBiometricLoginProfile();
  if (profile && profile.accountScope !== getIdentityAccountScope({ ...result.identity, identityKey: result.identityKey })) {
    rememberBiometricLoginProfile({ enabled: false });
  }
  clearBiometricAutoLoginSuppression();
  return result;
};

export const identityBiometricLogin = (options) => {
  if (!biometricLoginInFlight) biometricLoginInFlight = runBiometricLogin(options).finally(() => { biometricLoginInFlight = null; });
  return biometricLoginInFlight;
};

const runBiometricLogin = async ({ appId, manual = false }) => {
  if (!isNativeRuntime()) return identityPasskeyLogin();
  const profile = getBiometricAutoLoginProfile({ manual });
  if (!profile) return { success: false, unavailable: true };
  const availability = await getBiometricAvailability();
  if (!availability.available) return { success: false, unavailable: true };

  const device = getIdentityDevice();
  let deviceSecret;
  try { deviceSecret = await readTrustedDeviceSecret({
    deviceId: device.deviceId,
    requireBiometric: true,
    accountScope: profile.accountScope,
    reason: 'Xác thực để tự động đăng nhập HD Manager',
    throwOnError: true,
  }); } catch (error) {
    const cancelled = [11, 15, 16, 17].includes(Number(error?.code));
    if (Number(error?.code) === 21) rememberBiometricLoginProfile({ enabled: false });
    return { success: false, cancelled, message: cancelled ? 'Đã hủy xác thực. Bạn có thể dùng mật khẩu.' : 'Không thể mở credential. Hãy thử lại hoặc đăng nhập bằng mật khẩu.' };
  }
  if (!deviceSecret) return { success: false, cancelled: true };

  try {
    const result = await requestIdentityApi('/api/identity/biometric-login', {
      identifier: profile.identifier,
      appId,
      device,
      deviceSecret,
      biometricProof: true,
    });
    rememberIdentitySessionAccount(result);
    clearBiometricAutoLoginSuppression();
    return result;
  } catch (error) {
    if ([401, 403].includes(Number(error?.statusCode))) {
      rememberBiometricLoginProfile({ enabled: false });
      await removeTrustedDeviceSecret(device.deviceId, profile.accountScope);
    }
    throw error;
  }
};

export const getQuickLoginAvailability = async () => {
  if (isNativeRuntime()) return { ...(await getBiometricAvailability()), native: true };
  try {
    const available = Boolean(globalThis.isSecureContext && globalThis.PublicKeyCredential
      && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    return { available, native: false };
  } catch { return { available: false, native: false }; }
};

const passkeyError = (error) => {
  if (['NotAllowedError', 'AbortError'].includes(error?.name)) return new Error('Xác thực đã hủy hoặc hết thời gian. Bạn có thể thử lại hoặc dùng mật khẩu.');
  if (error?.name === 'InvalidStateError') return new Error('Thiết bị đã có passkey cho tài khoản này.');
  return error;
};

export const identityRegisterPasskey = async ({ idToken, password, label }) => {
  const availability = await getQuickLoginAvailability();
  if (!availability.available || availability.native) throw new Error('Trình duyệt này chưa hỗ trợ passkey. Hãy mở HD Manager bằng Safari hoặc Chrome trên thiết bị có khóa màn hình.');
  try {
    const { startRegistration } = await import('@simplewebauthn/browser');
    const challenge = await requestIdentityApi('/api/identity/passkey', { operation: 'register-options', password, label }, { idToken });
    const response = await startRegistration({ optionsJSON: challenge.options });
    return await requestIdentityApi('/api/identity/passkey', { operation: 'register-verify', challengeId: challenge.challengeId, response }, { idToken });
  } catch (error) { throw passkeyError(error); }
};

export const identityListPasskeys = ({ idToken }) => requestIdentityApi('/api/identity/passkey', { operation: 'list' }, { idToken });
export const identityRevokePasskey = ({ idToken, id, password }) => requestIdentityApi('/api/identity/passkey', { operation: 'revoke', id, password }, { idToken });

const identityPasskeyLogin = async () => {
  try {
    const { startAuthentication } = await import('@simplewebauthn/browser');
    const challenge = await requestIdentityApi('/api/identity/passkey', { operation: 'login-options' });
    const response = await startAuthentication({ optionsJSON: challenge.options });
    const result = await requestIdentityApi('/api/identity/passkey', { operation: 'login-verify', challengeId: challenge.challengeId, response, device: getIdentityDevice() });
    rememberIdentitySessionAccount(result);
    return result;
  } catch (error) { throw passkeyError(error); }
};

export const identityRegisterCompany = async ({ companyName, ownerName, phone, password, appId, companySettings }) => {
  const result = await requestIdentityApi('/api/identity/register-company', {
    companyName,
    ownerName,
    phone,
    password,
    appId,
    companySettings,
    device: getIdentityDevice(),
  });
  rememberIdentitySessionAccount(result);
  return result;
};

export const identityCompleteSetup = async ({ idToken, password, username, pin, biometricEnabled, trustDevice }) => {
  if (password && biometricEnabled) throw new Error('Hãy hoàn tất đổi mật khẩu trước khi bật lại sinh trắc học.');
  if (biometricEnabled && !(await getBiometricAvailability()).available) {
    throw new Error('Thiết bị chưa thiết lập sinh trắc học đủ bảo mật. Vui lòng dùng mật khẩu.');
  }
  const device = getIdentityDevice();
  const result = await requestIdentityApi('/api/identity/complete-setup', {
    device,
    password,
    ...(username !== undefined ? { username } : {}),
    pin,
    biometricEnabled: biometricEnabled === undefined ? undefined : false,
    trustDevice: Boolean(trustDevice || biometricEnabled),
  }, { idToken });
  const accountScope = rememberIdentitySessionAccount(result);
  if (password) {
    rememberBiometricLoginProfile({ enabled: false });
    await removeTrustedDeviceSecret(device.deviceId, accountScope);
  }
  if (result.deviceSecret) {
    try {
      if (biometricEnabled && Capacitor.getPlatform() !== 'android') {
        const verification = await authenticateBiometric('Xác nhận bật đăng nhập sinh trắc học');
        if (!verification.success) throw new Error(verification.message);
      }
    await storeTrustedDeviceSecret({
      deviceId: device.deviceId,
      secret: result.deviceSecret,
      biometricEnabled,
      accountScope,
    });
      if (biometricEnabled) {
        const confirmed = await requestIdentityApi('/api/identity/complete-setup', {
          device, biometricEnabled: true, deviceSecret: result.deviceSecret,
        }, { idToken });
        Object.assign(result, confirmed);
      }
    } catch (error) {
      await removeTrustedDeviceSecret(device.deviceId, accountScope);
      rememberBiometricLoginProfile({ enabled: false });
      throw error;
    }
  }
  if (biometricEnabled !== undefined) rememberBiometricLoginProfile({
    identity: { ...(result.identity || {}), identityKey: result.identityKey || result.identity?.identityKey || '' },
    enabled: Boolean(biometricEnabled && result.setup?.biometricEnabled),
  });
  clearBiometricAutoLoginSuppression();
  return result;
};

export const identitySetBiometric = async ({ idToken, enabled, identity = {} }) => {
  if (!isNativeRuntime()) throw new Error('Trên website, hãy đăng ký Passkey trong phần bảo mật tài khoản.');
  if (enabled) return identityCompleteSetup({ idToken, biometricEnabled: true, trustDevice: true });
  const device = getIdentityDevice();
  const accountScope = rememberIdentityAccountScope(identity);
  rememberBiometricLoginProfile({ enabled: false });
  await removeTrustedDeviceSecret(device.deviceId, accountScope);
  await removeTrustedDeviceSecret(device.deviceId);
  return requestIdentityApi('/api/identity/complete-setup', {
    device, biometricEnabled: false,
  }, { idToken });
};

export const identityRequestRecovery = async ({ identifier, pin = '' }) => {
  const device = getIdentityDevice();
  const accountScope = resolveIdentityAccountScope(identifier);
  if (isNativeRuntime() && !pin) {
    const profile = getBiometricAutoLoginProfile({ manual: true });
    if (!accountScope || profile?.accountScope !== accountScope) throw new Error('Tài khoản này chưa đăng ký sinh trắc trên thiết bị. Hãy dùng PIN hoặc liên hệ quản trị.');
    const deviceSecret = await readTrustedDeviceSecret({ deviceId: device.deviceId, accountScope,
      requireBiometric: true, throwOnError: true, reason: 'Xác thực để đặt lại mật khẩu HD Manager' });
    if (!deviceSecret) throw new Error('Chưa xác thực sinh trắc thành công.');
    return requestIdentityApi('/api/identity/request-recovery', { identifier, device, deviceSecret, biometricProof: true });
  }
  let deviceSecret = '';
  let biometricProof = false;
  const availability = await getBiometricAvailability();
  if (availability.available) {
    deviceSecret = await readTrustedDeviceSecret({ deviceId: device.deviceId, requireBiometric: true, accountScope });
    if (!deviceSecret && accountScope) {
      deviceSecret = await readTrustedDeviceSecret({ deviceId: device.deviceId, requireBiometric: true });
    }
    biometricProof = Boolean(deviceSecret);
  }
  if (!deviceSecret) {
    deviceSecret = await readTrustedDeviceSecret({ deviceId: device.deviceId, requireBiometric: false, accountScope });
  }
  if (!deviceSecret && accountScope) {
    deviceSecret = await readTrustedDeviceSecret({ deviceId: device.deviceId, requireBiometric: false });
  }
  if (!deviceSecret) throw new Error('Thiết bị này chưa được xác minh.');
  return requestIdentityApi('/api/identity/request-recovery', { identifier, device, deviceSecret, pin, biometricProof });
};

export const identityCompleteRecovery = ({ resetToken, password, identifier }) => requestIdentityApi('/api/identity/complete-recovery', {
  resetToken,
  password,
  identifier,
  device: getIdentityDevice(),
});

export const identityOwnerResetPassword = ({ idToken, employeeId, appId }) => requestIdentityApi(
  '/api/identity/owner-reset-password',
  { employeeId, appId },
  { idToken },
);

export const identityRequestOwnerReset = ({ identifier, appId }) => requestIdentityApi(
  '/api/identity/request-owner-reset',
  { identifier, appId },
);

export const identityApproveOwnerReset = ({ idToken, requestId, appId }) => requestIdentityApi(
  '/api/identity/approve-owner-reset',
  { requestId, appId },
  { idToken },
);

export const identityVerifyPin = ({ idToken, pin }) => requestIdentityApi('/api/identity/verify-pin', { pin }, { idToken });
export const identityRecordAttendance = async ({ idToken, identity, action, workRole, method }) => {
  const device = getIdentityDevice();
  const accountScope = getIdentityAccountScope(identity);
  const profile = getBiometricAutoLoginProfile({ manual: true });
  const deviceSecret = await readTrustedDeviceSecret({ deviceId: device.deviceId, accountScope,
    requireBiometric: profile?.accountScope === accountScope, reason: 'Xác nhận chấm công',
  });
  if (!deviceSecret) throw new Error('Chưa xác thực được thiết bị chấm công. Hãy đăng nhập bằng mật khẩu và đăng ký thiết bị tin cậy.');
  return requestIdentityApi('/api/identity/attendance', { device, deviceSecret, action, workRole, method }, { idToken });
};
export const identityListDevices = ({ idToken }) => requestIdentityApi('/api/identity/devices', {}, { idToken });
export const identityRevokeDevices = async ({ idToken, deviceId = '', all = false, identity = {} }) => {
  const result = await requestIdentityApi('/api/identity/revoke-devices', { deviceId, all }, { idToken });
  if (all || deviceId === getIdentityDevice().deviceId) {
    await removeTrustedDeviceSecret(
      deviceId || getIdentityDevice().deviceId,
      getIdentityAccountScope(identity),
    );
    rememberBiometricLoginProfile({ enabled: false });
  }
  return result;
};
export const identityLogout = ({ idToken }) => requestIdentityApi('/api/identity/logout', { device: getIdentityDevice() }, { idToken });
export const identityListAudit = ({ idToken }) => requestIdentityApi('/api/identity/audit', {}, { idToken });
export const identityDeleteAccount = async ({ idToken, currentPassword, confirmation, identity = {} }) => {
  const result = await requestIdentityApi('/api/identity/delete-account', {
    currentPassword,
    confirmation,
  }, { idToken });
  if (result?.success !== true) throw new Error('Máy chủ chưa xác nhận xóa tài khoản. Vui lòng thử lại.');
  const device = getIdentityDevice();
  const accountScope = getIdentityAccountScope(identity);
  let localCleanupPending = false;
  for (const cleanup of [
    () => removeTrustedDeviceSecret(device.deviceId, accountScope),
    () => rememberBiometricLoginProfile({ enabled: false }),
    () => {
      if (typeof window === 'undefined') return;
      const index = readJson(DEVICE_ACCOUNT_INDEX_KEY) || {};
      getIdentityAliases(identity).forEach(alias => delete index[alias]);
      writeJson(DEVICE_ACCOUNT_INDEX_KEY, index);
    },
  ]) {
    try { await cleanup(); } catch { localCleanupPending = true; }
  }
  // The server has already deleted and revoked this identity. Storage failures
  // must not report a failed deletion or prevent the caller from signing out.
  return { ...result, localCleanupPending };
};

export const customerPortalBootstrap = ({ idToken, appId }) => requestIdentityApi('/api/customer/bootstrap', {
  appId,
}, { idToken });

export const customerRedeemPoints = ({
  idToken,
  appId,
  customerId,
  pointsToUse,
  amount,
  requestId,
}) => requestIdentityApi('/api/customer/redeem-points', {
  appId,
  customerId,
  pointsToUse,
  amount,
  requestId,
}, { idToken });

export const customerCreateDebtPayment = ({ idToken, appId, orderIds }) => requestIdentityApi(
  '/api/customer/create-debt-payment',
  { appId, orderIds },
  { idToken },
);

export const requestAiGenerateContent = async ({ idToken, appId, request }) => fetchWithTimeout(
  getIdentityApiUrl('/api/ai/generate-content'),
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ appId, request }),
  },
  AI_REQUEST_TIMEOUT_MS,
);

export const getIdentityApiUrlForDiagnostics = () => getIdentityApiBaseUrl();
