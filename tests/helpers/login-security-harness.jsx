import React from 'react';
import { createRoot } from 'react-dom/client';
import LoginReference from '../../development/hd-manager/application/src/features/identity/HdLoginReference.jsx';
import SecurityCenter from '../../development/hd-manager/application/src/features/identity/IdentitySecurityCenter.jsx';
import '../../development/hd-manager/application/src/index.css';

const device = { deviceId: 'fixture', name: 'Chrome · Máy này', trusted: true };
const devices = [device, { deviceId: 'other', name: 'Android · App HD', trusted: true }];
const state = window.testIdentity = {};
const fixturePhone = new URLSearchParams(location.search).get('phone') || '0900000148';
let verified = false;
const i = {
  getIdentityDevice: () => device,
  identityListDevices: async () => ({ devices }),
  identityListAudit: async () => ({ entries: [] }),
  identityCompleteSetup: async data => { state.changed = data; return { success: true }; },
  identityDeleteAccount: async data => { state.deleted = data; return { success: true }; },
  identityPhoneSecurity: async ({ enabled, verifyPhone, smsToken }) => {
    if (verifyPhone && smsToken) { verified = true; state.phoneVerified = true; }
    return { enabled: Boolean(enabled), verified, phone: '+84' + fixturePhone.slice(1) };
  },
  identityRevokeDevices: async data => { state.revoked = data; return { success: true }; },
};
const root = createRoot(document.getElementById('root'));
if (location.search.includes('security')) {
  root.render(<SecurityCenter standalone identityApi={i} identityUser={{ identityKey: 'fixture', phone: fixturePhone }}
    onGetIdentityToken={async () => 'fixture-token'} onLogout={() => { state.loggedOut = true; }} />);
} else {
  root.render(<LoginReference onLogin={async (phone, password, proof) => {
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
