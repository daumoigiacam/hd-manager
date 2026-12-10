import React from 'react';
import { createRoot } from 'react-dom/client';
import LoginReference from '../../development/hd-manager/application/src/features/identity/HdLoginReference.jsx';
import SecurityCenter from '../../development/hd-manager/application/src/features/identity/IdentitySecurityCenter.jsx';
import PinUnlock from '../../development/hd-manager/application/src/features/identity/PinUnlock.jsx';
import { InstantHomeNavigation } from '../../development/hd-manager/application/src/layout/InstantHome.jsx';
import '../../development/hd-manager/application/src/index.css';
import '../../development/hd-manager/application/src/features/settings/settings-reference.css';

const query = new URLSearchParams(location.search);
const reference = query.has('reference');
const native = query.has('native');
const device = { deviceId: 'fixture', name: reference ? 'iPhone' : 'Chrome · Máy này', trusted: true };
const devices = [
  device,
  ...(reference ? [{ deviceId: 'computer', name: 'Máy tính · Chrome', platform: 'web', trusted: true }] : []),
  { deviceId: 'other', name: 'Android · App HD', trusted: true },
];
const state = window.testIdentity = {};
const fixturePhone = query.get('phone') || '0900000148';
let verified = query.has('verified');
const i = {
  getIdentityDevice: () => device,
  identityListDevices: async () => ({ devices }),
  identityListAudit: async () => ({ entries: query.has('referenceOverview') ? [{id: 'fixture-audit', action: 'Đăng nhập', createdAt: '2026-12-10T08:30:00+07:00'}] : [] }),
  getQuickLoginAvailability: async () => ({ native, available: native, label: native ? 'Face ID' : '' }),
  identityCompleteSetup: async data => { state.changed = data; return { success: true }; },
  identityDeleteAccount: async data => { state.deleted = data; return { success: true }; },
  identityPhoneSecurity: async ({ enabled, verifyPhone, smsToken }) => {
    if (verifyPhone && smsToken) { verified = true; state.phoneVerified = true; }
    return { enabled: Boolean(enabled), verified, phone: '+84' + fixturePhone.slice(1) };
  },
  identityRevokeDevices: async data => { state.revoked = data; return { success: true }; },
};
const root = createRoot(document.getElementById('root'));
if (query.has('pinUnlock')) {
  root.render(<PinUnlock onBiometric={() => { state.biometricRetried = true; }}
    onVerify={async pin => { state.unlocked = pin === '112233'; }} onLogout={() => location.assign(location.pathname)} />);
} else if (query.has('security')) {
  const security = <SecurityCenter standalone identityApi={i} identityUser={{ identityKey: 'fixture', phone: fixturePhone }}
    onGetIdentityToken={async () => 'fixture-token'} onBack={reference ? () => location.assign(location.pathname) : undefined}
    onLogout={() => { state.loggedOut = true; if (reference && state.deleted) location.assign(location.pathname); }} />;
  if (query.has('referenceOverview')) {
    const back = () => location.assign(location.pathname);
    root.render(<div className="mobile-app-shell hd-app-shell hd-shell--staff" data-hd-instant-shell="" data-active-tab="settings"
      style={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
      <main className="hd-app-content" style={{ flex: 1 }}>
        <div className="settings-ref" data-settings-page="security" style={{ padding: '46px 24px 12px' }}>{security}</div>
      </main>
      <nav className="hd-app-navigation">
        <InstantHomeNavigation active="settings" variant="settings" className="mobile-footer-nav"
          onNavigate={back} onReport={back} onSettings={() => location.reload()} />
      </nav>
    </div>);
  } else root.render(security);
} else {
  root.render(<LoginReference onBiometricLogin={async () => ({ success: false, message: 'Giữ máy ngang tầm mặt rồi thử lại' })}
    onLogin={async (phone, password, proof) => {
    if (query.get('login') === 'unregistered') return { code: 'ACCOUNT_NOT_FOUND' };
    if (query.get('login') === 'busy') await new Promise(resolve => { state.resumeLogin = resolve; });
    if (reference && password === 'incorrect123') return { code: 'LOGIN_REJECTED', remaining: 2 };
    if (password === 'locked123') return { code: 'LOGIN_LOCKED', waitSeconds: 900 };
    if (password === 'correct123' && !proof) return { code: 'SMS_OTP_REQUIRED', phone };
    if (proof) { state.signedIn = !!proof; return { success: true }; }
    return { success: false, message: 'Số điện thoại hoặc mật khẩu không đúng.' };
  }} onCheckRegistrationPhone={async () => {
    const scenario = new URLSearchParams(location.search).get('registration');
    state.registrationChecks = (state.registrationChecks || 0) + 1;
    if (scenario === 'unavailable') throw new Error('Fixture connection failure');
    if (scenario === 'duplicate' || state.registeredSinceFirstCheck) {
      throw Object.assign(new Error('Fixture account exists'), { statusCode: 409, code: 'ACCOUNT_EXISTS' });
    }
    return { success: true, canSendOtp: true };
  }} onRegister={async (name, phone, password, ownerName, proof) => {
    state.register = { name, phone, ownerName, verified: !!proof };
    return { success: true, requiresSetup: true };
  }} onForgotPassword={async ({ smsToken }) => {
    state.recoveryVerified = !!smsToken;
    return { success: !!smsToken, resetToken: 'fixture-reset' };
  }} onCompleteRecovery={async ({ resetToken }) => {
    state.passwordReset = resetToken === 'fixture-reset';
    return { success: state.passwordReset };
  }} renderSetup={() => <p>Hoàn tất đăng ký</p>} />);
}
