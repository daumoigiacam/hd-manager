import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, Fingerprint, KeyRound, Lock, LogOut, ShieldCheck, Smartphone, Trash2, BellRing } from 'lucide-react';
import { AuthPassword } from './HdLoginReference.jsx';
import { firebasePhoneOtpEnabled } from '../../services/firebasePhoneProof.js';
import PhoneSecurityEditor from './PhoneSecurityEditor.jsx';
import { PinKeypad } from './PinKeypad.jsx';
import PasskeySettings from './PasskeySettings.jsx';
import SecurityDialog from './SecurityDialog.jsx';
import { normalizeAccountDeletionConfirmation, validateAccountDeletion } from './accountDeletion.js';
import { getBiometricAutoLoginProfile, getIdentityAccountScope } from '../../services/identityCenter.js';

export default function IdentitySecurityCenter({
  standalone = false,
  identityApi,
  identityUser,
  vpsMode = false,
  onGetIdentityToken,
  onLogout,
}) {
  const {
    getIdentityDevice,
    identityCompleteSetup,
    identityChangePassword,
    identityStartEmailChange,
    identityVerifyEmailChange,
    identityCompleteEmailChange,
    identityDeleteAccount,
    identityListAudit,
    identityListDevices,
    identityRevokeDevices,
    identitySetBiometric,
    identityPhoneSecurity,
  } = identityApi;
  const [expanded, setExpanded] = useState(standalone);
  const [devices, setDevices] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);
  const [securityStatus, setSecurityStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeEditor, setActiveEditor] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [nextEmail, setNextEmail] = useState('');
  const [emailChangeChallengeId, setEmailChangeChallengeId] = useState('');
  const [emailChangeCode, setEmailChangeCode] = useState('');
  const [emailChangeProof, setEmailChangeProof] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');
  const [deletionPassword, setDeletionPassword] = useState('');
  const [deletionConfirmation, setDeletionConfirmation] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
  const [pinStep, setPinStep] = useState(0);
  const [smsStatus, setSmsStatus] = useState({ verified: false, enabled: false, phone: '' });
  const [showLoginAlerts, setShowLoginAlerts] = useState(true);
  const showSmsOption = !vpsMode && firebasePhoneOtpEnabled && typeof identityPhoneSecurity === 'function';
  const deletionInFlight = useRef(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [quickLogin, setQuickLogin] = useState({ available: false, native: false });
  useEffect(() => {
    let active = true;
    if (!vpsMode && identityApi.getQuickLoginAvailability) identityApi.getQuickLoginAvailability().then(result => { if (active) setQuickLogin(result); });
    return () => { active = false; };
  }, [identityApi, vpsMode]);
  const device = useMemo(() => getIdentityDevice(), [getIdentityDevice]);
  const identityReady = Boolean(identityUser?.phone || identityUser?.id);
  const accountScope = getIdentityAccountScope(identityUser);
  const tokenGetter = useRef(onGetIdentityToken);
  tokenGetter.current = onGetIdentityToken;
  const refreshInFlight = useRef(false);

  const refreshSecurityData = useCallback(async () => {
    if (!identityReady || refreshInFlight.current) return;
    refreshInFlight.current = true;
    setIsLoading(true);
    setSecurityStatus('');
    try {
      const idToken = vpsMode ? undefined : await tokenGetter.current?.();
      if (!vpsMode && !idToken) throw new Error('Phiên đăng nhập bảo mật đã hết hạn.');
      const [deviceResult, auditResult, smsResult] = await Promise.allSettled([
        identityListDevices(vpsMode ? {} : { idToken }),
        identityListAudit(vpsMode ? {} : { idToken }),
        showSmsOption ? identityPhoneSecurity({ idToken }) : null,
      ]);
      if (deviceResult.status === 'rejected') throw deviceResult.reason;
      setDevices(deviceResult.value?.devices || []);
      if (smsResult.status === 'fulfilled' && smsResult.value) setSmsStatus(smsResult.value);
      if (auditResult.status === 'fulfilled') {
        setAuditEntries(auditResult.value?.entries || []);
      } else if (vpsMode) {
        setAuditEntries([]);
        setSecurityStatus('Thiết bị đã được tải. Nhật ký bảo mật VPS yêu cầu quyền audit.read.');
      }
      const currentDevice = (deviceResult.value?.devices || []).find(item => item.deviceId === device.deviceId);
      const localProfile = getBiometricAutoLoginProfile({ manual: true });
      setBiometricEnabled(!vpsMode && Boolean(currentDevice?.biometricEnabled && localProfile?.accountScope === accountScope));
    } catch (error) {
      setSecurityStatus(error?.message || 'Không thể tải thông tin bảo mật.');
    } finally {
      refreshInFlight.current = false;
      setIsLoading(false);
    }
  }, [device.deviceId, identityListAudit, identityListDevices, identityReady, accountScope, vpsMode, showSmsOption, identityPhoneSecurity]);

  useEffect(() => {
    if (expanded) refreshSecurityData();
  }, [expanded, refreshSecurityData]);

  const runSensitiveUpdate = async (event) => {
    event.preventDefault();
    if (!identityReady) return;
    if (vpsMode && activeEditor !== 'password') {
      setSecurityStatus('VPS mode chỉ hỗ trợ đổi mật khẩu qua Identity API.');
      return;
    }
    if (activeEditor === 'password' && (!newPassword || newPassword !== newPasswordConfirm)) {
      setSecurityStatus('Mật khẩu mới chưa khớp.');
      return;
    }
    if (activeEditor === 'password' && !currentPassword) {
      setSecurityStatus('Nhập mật khẩu hiện tại để xác nhận thay đổi.');
      return;
    }
    if (activeEditor === 'pin' && !/^\d{6}$/.test(currentPin)) {
      setSecurityStatus('Nhập PIN hiện tại gồm 6 số để xác nhận thay đổi.');
      return;
    }
    if (activeEditor === 'pin' && (!/^\d{6}$/.test(newPin) || newPin !== newPinConfirm)) {
      setSecurityStatus('PIN mới phải gồm 6 số và khớp xác nhận.');
      return;
    }
    setIsLoading(true);
    setSecurityStatus('');
    try {
      if (vpsMode) {
        await identityChangePassword({ currentPassword, newPassword });
      } else {
        const idToken = await onGetIdentityToken?.();
        if (!idToken) throw new Error('Phiên đăng nhập bảo mật đã hết hạn.');
        const result = await identityCompleteSetup({
          idToken,
          password: activeEditor === 'password' ? newPassword : undefined,
          pin: activeEditor === 'pin' ? newPin : undefined,
          currentPassword: activeEditor === 'password' ? currentPassword : undefined,
          currentPin: activeEditor === 'pin' ? currentPin : undefined,
        });
        if (result?.setup) setBiometricEnabled(Boolean(result.setup.biometricEnabled));
        if (activeEditor === 'password') {
          setActiveEditor('');
          setCurrentPassword('');
          setNewPassword('');
          setNewPasswordConfirm('');
          await onLogout?.();
          return;
        }
      }
      setActiveEditor('');
      setCurrentPassword('');
      setCurrentPin('');
      setNewPassword('');
      setNewPasswordConfirm('');
      setNewPin('');
      setNewPinConfirm('');
      await refreshSecurityData();
      setSecurityStatus(activeEditor === 'password' ? 'Đã đổi mật khẩu.' : 'Đã đổi PIN.');
    } catch (error) {
      setSecurityStatus(error?.message || 'Không thể cập nhật thông tin bảo mật.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleBiometric = async () => {
    if (!identityReady) return;
    setIsLoading(true);
    setSecurityStatus('');
    try {
      const idToken = await onGetIdentityToken?.();
      if (!idToken) throw new Error('Phiên đăng nhập bảo mật đã hết hạn.');
      const result = await identitySetBiometric({ idToken, enabled: !biometricEnabled, identity: identityUser });
      setBiometricEnabled(Boolean(result?.setup?.biometricEnabled));
      setSecurityStatus(!biometricEnabled ? 'Đã bật sinh trắc học trên thiết bị này.' : 'Đã tắt sinh trắc học trên thiết bị này.');
      await refreshSecurityData();
    } catch (error) {
      setBiometricEnabled(Boolean(getBiometricAutoLoginProfile({ manual: true })));
      setSecurityStatus(error?.message || 'Không thể cập nhật sinh trắc học.');
    } finally {
      setIsLoading(false);
    }
  };

  const registerCurrentDevice = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const idToken = await tokenGetter.current?.();
      if (!idToken) throw new Error('Vui lòng đăng nhập lại bằng mật khẩu.');
      await identityCompleteSetup({ idToken, trustDevice: true, biometricEnabled: false });
      await refreshSecurityData();
    } catch (error) {
      setSecurityStatus(error.message || 'Không thể đăng ký thiết bị.');
    } finally { setIsLoading(false); }
  };

  const revokeDevice = async (deviceId, all = false) => {
    if (!identityReady || !window.confirm(all ? 'Đăng xuất khỏi tất cả thiết bị tin cậy?' : 'Thu hồi thiết bị này?')) return;
    setIsLoading(true);
    setSecurityStatus('');
    try {
      const idToken = vpsMode ? undefined : await onGetIdentityToken?.();
      if (!vpsMode && !idToken) throw new Error('Phiên đăng nhập bảo mật đã hết hạn.');
      await identityRevokeDevices({ idToken, deviceId, all, identity: identityUser });
      if (all || deviceId === device.deviceId) {
        await onLogout?.();
        return;
      }
      setSecurityStatus('Đã thu hồi thiết bị.');
      await refreshSecurityData();
    } catch (error) {
      setSecurityStatus(error?.message || 'Không thể thu hồi thiết bị.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAccount = async (event) => {
    event.preventDefault();
    if (!identityReady || vpsMode || isLoading || deletionInFlight.current) return;
    const validation = validateAccountDeletion({ password: deletionPassword, confirmation: deletionConfirmation });
    if (validation) {
      setSecurityStatus(validation);
      return;
    }
    deletionInFlight.current = true;
    setIsDeleting(true);
    setIsLoading(true);
    setSecurityStatus('');
    try {
      const idToken = await onGetIdentityToken?.();
      if (!idToken) throw new Error('Phiên đăng nhập bảo mật đã hết hạn.');
      const result = await identityDeleteAccount({
        idToken,
        currentPassword: deletionPassword,
        confirmation: normalizeAccountDeletionConfirmation(deletionConfirmation),
        identity: identityUser,
      });
      if (result?.success !== true) throw new Error('Máy chủ chưa xác nhận xóa tài khoản. Vui lòng thử lại.');
      try { window.sessionStorage.setItem('hd-account-deleted', '1'); } catch { /* Logout remains available. */ }
      setSecurityStatus('Tài khoản đã được xóa.');
      setDeletionPassword('');
      setDeletionConfirmation('');
      await onLogout?.();
    } catch (error) {
      setSecurityStatus(error?.message || 'Không thể xóa tài khoản.');
    } finally {
      deletionInFlight.current = false;
      setIsDeleting(false);
      setIsLoading(false);
    }
  };

  const resetEmailChangeState = () => {
    setNextEmail('');
    setEmailChangeChallengeId('');
    setEmailChangeCode('');
    setEmailChangeProof('');
  };

  const startEmailChange = async (event) => {
    event.preventDefault();
    const email = `${nextEmail || ''}`.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setSecurityStatus('Vui lòng nhập email mới hợp lệ.');
      return;
    }
    setIsLoading(true);
    setSecurityStatus('');
    try {
      const result = await identityStartEmailChange(email);
      setNextEmail(email);
      setEmailChangeChallengeId(result.challengeId || '');
      setEmailChangeCode('');
      setEmailChangeProof('');
      setActiveEditor('email-verify');
      setSecurityStatus('Mã xác minh đã được gửi tới email mới.');
    } catch (error) {
      setSecurityStatus(error?.message || 'Không thể gửi mã xác minh email.');
    } finally {
      setIsLoading(false);
    }
  };

  const verifyEmailChange = async (event) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(emailChangeCode)) {
      setSecurityStatus('Mã xác minh cần gồm 6 chữ số.');
      return;
    }
    setIsLoading(true);
    setSecurityStatus('');
    try {
      const result = await identityVerifyEmailChange({
        challengeId: emailChangeChallengeId,
        code: emailChangeCode,
      });
      if (!result?.proof) throw new Error('Mã xác minh không hợp lệ hoặc đã hết hạn.');
      setEmailChangeProof(result.proof);
      setEmailChangeCode('');
      setActiveEditor('email-complete');
      setSecurityStatus('Email mới đã được xác minh.');
    } catch (error) {
      setSecurityStatus(error?.message || 'Mã xác minh không hợp lệ hoặc đã hết hạn.');
    } finally {
      setIsLoading(false);
    }
  };

  const completeEmailChange = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    setSecurityStatus('');
    try {
      await identityCompleteEmailChange({
        challengeId: emailChangeChallengeId,
        proof: emailChangeProof,
      });
      resetEmailChangeState();
      setActiveEditor('');
      setSecurityStatus('Đã đổi email. Vui lòng đăng nhập lại để tiếp tục.');
      await onLogout?.();
    } catch (error) {
      setSecurityStatus(error?.message || 'Không thể đổi email. Vui lòng xác minh lại.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatAuditTime = (value) => {
    try {
      if (!value) return 'Chưa có thời gian';
      const date = typeof value.toDate === 'function' ? value.toDate()
        : typeof value === 'object' && ('seconds' in value || '_seconds' in value)
          ? new Date(Number(value.seconds ?? value._seconds) * 1000)
          : new Date(value);
      return Number.isFinite(date.getTime()) ? date.toLocaleString('vi-VN') : 'Chưa có thời gian';
    } catch {
      return 'Chưa có thời gian';
    }
  };

  return (
    <section className="hd-identity-security hs-shell">
      {!standalone && <button type="button" onClick={() => setExpanded(value => !value)} className="flex w-full items-center justify-between gap-3 p-4 text-left">
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white"><Lock size={18} /></span>
          <span>
            <strong className="block text-sm text-slate-900">Bảo mật tài khoản</strong>
            <span className="mt-0.5 block text-xs text-slate-500">Thiết bị tin cậy, PIN và lịch sử đăng nhập</span>
          </span>
        </span>
        {expanded ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
      </button>}
      {expanded && (
        <div className="hs-content">
          {!identityReady ? (
            <div className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">Tài khoản này chưa hoàn tất Identity Center. Hãy đăng xuất và đăng nhập lại để thiết lập PIN và thiết bị tin cậy.</div>
          ) : (
            <>
              <div className="hs-heading"><h1>Bảo mật</h1><ShieldCheck size={21} /></div>
              <div className="hs-score"><ShieldCheck size={28} /><span>
                <strong>{smsStatus.enabled ? 'Xác thực hai lớp đang bật' : 'Bảo vệ tài khoản'}</strong>
                <small>{smsStatus.enabled ? 'Đăng nhập bằng mật khẩu và mã SMS' : 'Quản lý đăng nhập và thiết bị tin cậy'}</small>
              </span></div>
              <h2 className="hs-label">Đăng nhập</h2>
              <div className="hs-card">
                <div className="hs-row"><Smartphone size={18} /><strong>{vpsMode ? identityUser.email : identityUser.phone || 'Chưa cập nhật'}</strong>
                  {smsStatus.verified ? <small>Đã xác minh</small> : showSmsOption && <button type="button" className="ha-text"
                    disabled={!smsStatus.phone || isLoading} onClick={() => setActiveEditor('verify-phone')}>Xác minh số</button>}</div>
                <button className="hs-row" type="button" onClick={() => { setSecurityStatus(''); setActiveEditor('password'); }}><Lock size={18} /><strong>Đổi mật khẩu</strong><ChevronRight size={16} /></button>
                {vpsMode && <button className="hs-row" type="button" onClick={() => { resetEmailChangeState(); setActiveEditor('email-start'); }}><Smartphone size={18} /><strong>Đổi email</strong><ChevronRight size={16} /></button>}
                {!vpsMode && <button className="hs-row" type="button" onClick={() => {
                  setPinStep(0); setCurrentPin(''); setNewPin(''); setNewPinConfirm(''); setSecurityStatus(''); setActiveEditor('pin');
                }}><KeyRound size={18} /><strong>Đổi mã PIN</strong><ChevronRight size={16} /></button>}
              </div>
              <h2 className="hs-label">Bảo vệ</h2>
              <div className="hs-card">
                {!vpsMode && <div className="hs-row"><Fingerprint size={18} /><strong>Face ID / vân tay</strong>
                  {quickLogin.native ? <input className="hs-switch" type="checkbox" role="switch" aria-label="Đăng nhập bằng sinh trắc học" checked={biometricEnabled}
                    disabled={isLoading || (!biometricEnabled && !quickLogin.available)} onChange={toggleBiometric} /> :
                    <button type="button" className="ha-text" disabled={!quickLogin.available} onClick={() => setActiveEditor('biometric')}>Passkey</button>}</div>}
                {showSmsOption && <button className="hs-row" type="button" disabled={!smsStatus.phone || isLoading} onClick={() => setActiveEditor('sms')}>
                  <ShieldCheck size={18} /><strong>Xác thực hai lớp (OTP)</strong><small>{smsStatus.enabled ? 'Đang bật' : 'Đang tắt'}</small><ChevronRight size={16} /></button>}
                <label className="hs-row"><BellRing size={18} /><strong>Thiết bị khác đã đăng nhập</strong>
                  <input type="checkbox" className="hs-switch" role="switch" checked={showLoginAlerts} onChange={event => setShowLoginAlerts(event.target.checked)} /></label>
                {showLoginAlerts && devices.some(item => item.deviceId !== device.deviceId && !item.revokedAt) &&
                  <div className="hs-device-notice">Có thiết bị khác đã đăng nhập. Xem và thu hồi trong Thiết bị tin cậy.</div>}
              </div>
              <h2 className="hs-label">Thiết bị</h2>
              <div className="hs-card">
                <button className="hs-row" type="button" onClick={() => setActiveEditor('devices')}><Smartphone size={18} />
                  <strong>Thiết bị tin cậy<small>{device.name}</small></strong><ChevronRight size={16} /></button>
                <button className="hs-row" type="button" disabled={isLoading} onClick={onLogout}><LogOut size={18} /><strong>Đăng xuất máy này</strong><ChevronRight size={16} /></button>
              </div>
              {!vpsMode && <button className="hs-row hs-card hs-delete" type="button" disabled={isLoading || isDeleting} onClick={() => {
                setSecurityStatus(''); setDeleteAcknowledged(false); setDeletionPassword(''); setDeletionConfirmation(''); setActiveEditor('delete-warning');
              }}><Trash2 size={18} /><strong>Xóa tài khoản</strong><ChevronRight size={16} /></button>}
              {['sms', 'verify-phone'].includes(activeEditor) && <PhoneSecurityEditor info={smsStatus} verifyPhone={activeEditor === 'verify-phone'}
                onClose={() => setActiveEditor('')} onSave={async payload => {
                const idToken = await tokenGetter.current?.();
                if (!idToken) throw new Error('Vui lòng đăng nhập lại.');
                const result = await identityPhoneSecurity({ idToken, ...payload });
                setSmsStatus(previous => ({ ...previous, ...result })); setActiveEditor('');
                setSecurityStatus(payload.verifyPhone ? 'Đã xác minh số điện thoại.' : result.enabled
                  ? 'Đã bật xác thực hai lớp bằng SMS.' : 'Đã tắt xác thực hai lớp bằng SMS.');
              }} />}
              {activeEditor === 'biometric' && !vpsMode && !quickLogin.native && quickLogin.available && <SecurityDialog title="Đăng nhập bằng Passkey" onClose={() => setActiveEditor('')}><PasskeySettings identityApi={identityApi} onGetIdentityToken={onGetIdentityToken} /></SecurityDialog>}
              {activeEditor === 'password' && <SecurityDialog title="Đổi mật khẩu" busy={isLoading} onClose={() => {
                setActiveEditor(''); setCurrentPassword(''); setNewPassword(''); setNewPasswordConfirm(''); setSecurityStatus('');
              }}>
                <form className="hs-form" onSubmit={runSensitiveUpdate}>
                  <AuthPassword label="Mật khẩu hiện tại" value={currentPassword} onChange={setCurrentPassword} disabled={isLoading} />
                  <AuthPassword label="Mật khẩu mới" value={newPassword} onChange={setNewPassword} autoComplete="new-password" disabled={isLoading} />
                  <AuthPassword label="Nhập lại mật khẩu mới" value={newPasswordConfirm} onChange={setNewPasswordConfirm} autoComplete="new-password" disabled={isLoading} />
                  <div className="ha-checks">{[[newPassword.length >= 8, '8+ ký tự'], [/\d/.test(newPassword), 'Có chữ số'],
                    [newPassword && newPassword !== currentPassword, 'Khác mật khẩu cũ']].map(([valid, label]) =>
                    <span key={label} data-valid={Boolean(valid)}>{label}</span>)}</div>
                  <button className="ha-primary" disabled={isLoading}>{isLoading ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
                  {securityStatus && <p role="alert" className="ha-error">{securityStatus}</p>}
                  <button type="button" className="ha-text" onClick={onLogout} disabled={isLoading}>Quên mật khẩu hiện tại?</button>
                </form>
              </SecurityDialog>}
              {activeEditor === 'pin' && <SecurityDialog title={['PIN hiện tại','PIN mới','Nhập lại PIN mới'][pinStep]} busy={isLoading} onClose={() => {
                setActiveEditor(''); setCurrentPin(''); setNewPin(''); setNewPinConfirm(''); setSecurityStatus('');
              }}>
                <form className="hs-form" onSubmit={event => {
                  if (pinStep === 2) return runSensitiveUpdate(event);
                  event.preventDefault(); setPinStep(pinStep + 1);
                }}>
                  <p className="hs-progress">{pinStep + 1} / 3</p>
                  <PinKeypad value={[currentPin, newPin, newPinConfirm][pinStep]} onChange={[setCurrentPin, setNewPin, setNewPinConfirm][pinStep]} disabled={isLoading} />
                  <button className="ha-primary" disabled={isLoading || [currentPin, newPin, newPinConfirm][pinStep].length !== 6}>{pinStep === 2 ? 'Lưu mã PIN' : 'Tiếp tục'}</button>
                  {securityStatus && <p role="alert" className="ha-error">{securityStatus}</p>}
                </form>
              </SecurityDialog>}
              {activeEditor === 'email-start' && (
                <form onSubmit={startEmailChange} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <input type="email" value={nextEmail} onChange={event => setNextEmail(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500" placeholder="Email mới" autoComplete="email" />
                  <button type="submit" disabled={isLoading} className="w-full rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50">{isLoading ? 'Đang gửi mã...' : 'Gửi mã xác minh'}</button>
                </form>
              )}
              {activeEditor === 'email-verify' && (
                <form onSubmit={verifyEmailChange} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <input type="text" inputMode="numeric" maxLength={6} value={emailChangeCode} onChange={event => setEmailChangeCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-sm tracking-[0.3em] outline-none focus:border-emerald-500" placeholder="Mã 6 số" autoComplete="one-time-code" />
                  <button type="submit" disabled={isLoading} className="w-full rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50">{isLoading ? 'Đang xác minh...' : 'Xác minh email'}</button>
                </form>
              )}
              {activeEditor === 'email-complete' && (
                <form onSubmit={completeEmailChange} className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-xs leading-5 text-emerald-800">Email mới đã được xác minh. Xác nhận để cập nhật email và đăng xuất các phiên hiện có.</p>
                  <button type="submit" disabled={isLoading} className="w-full rounded-lg bg-emerald-700 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50">{isLoading ? 'Đang cập nhật...' : 'Xác nhận đổi email'}</button>
                </form>
              )}
              {activeEditor === 'devices' && <SecurityDialog title="Thiết bị tin cậy" busy={isLoading} onClose={() => setActiveEditor('')}><div className="space-y-2">
                <div className="flex items-center justify-between">
                  {!vpsMode && !devices.some(item => item.deviceId === device.deviceId && item.trusted && !item.revokedAt) &&
                    <button type="button" className="ha-text" disabled={isLoading} onClick={registerCurrentDevice}>Tin cậy máy này</button>}
                  <button type="button" onClick={refreshSecurityData} disabled={isLoading} className="text-xs font-semibold text-emerald-700">Làm mới</button>
                </div>
                {(devices || []).map(item => (
                  <div key={item.deviceId} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2.5 text-xs">
                    <span className="min-w-0">
                      <strong className="block truncate text-slate-800">{item.name || 'Thiết bị'}{item.deviceId === device.deviceId && ' · Máy này'}</strong>
                      <span className="block truncate text-slate-500">{item.platform} · Lần cuối {formatAuditTime(item.lastLoginAt)}</span>
                    </span>
                    {item.revokedAt ? <span className="text-slate-400">Đã thu hồi</span> : <button type="button" onClick={() => revokeDevice(item.deviceId)} className="shrink-0 font-semibold text-red-600">Thu hồi</button>}
                  </div>
                ))}
                <button type="button" onClick={() => revokeDevice('', true)} disabled={isLoading || devices.length === 0} className="w-full rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-50">Đăng xuất tất cả thiết bị</button>
              </div>
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-slate-900">Lịch sử bảo mật</h4>
                {auditEntries.length ? auditEntries.slice(0, 8).map(entry => (
                  <div key={entry.id} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-medium text-slate-700">{`${entry.action || ''}`.replace(/_/g, ' ')}</span>
                    <time className="shrink-0 text-slate-400">{formatAuditTime(entry.createdAt)}</time>
                  </div>
                )) : <p className="text-xs text-slate-500">Chưa có nhật ký bảo mật.</p>}
              </div>
              </SecurityDialog>}
              {activeEditor === 'delete-warning' && !vpsMode && <SecurityDialog title="Xóa tài khoản?" onClose={() => setActiveEditor('')}>
                <div className="hs-form">
                  <p>Thông tin xác thực và quyền truy cập tài khoản sẽ bị xóa. Hóa đơn và hồ sơ nghiệp vụ được giữ theo chính sách lưu trữ.</p>
                  <label className="ha-consent"><input type="checkbox" checked={deleteAcknowledged} onChange={event => setDeleteAcknowledged(event.target.checked)} />
                    Tôi hiểu và muốn xóa</label>
                  <button type="button" className="ha-primary ha-danger" disabled={!deleteAcknowledged} onClick={() => {
                    setDeletionConfirmation('XOA TAI KHOAN'); setActiveEditor('delete');
                  }}>Tiếp tục</button>
                  <button type="button" className="ha-text" onClick={() => setActiveEditor('')}>Giữ lại tài khoản</button>
                </div>
              </SecurityDialog>}
              {activeEditor === 'delete' && !vpsMode && <SecurityDialog title="Xác nhận xóa" busy={isDeleting} onClose={() => { setActiveEditor(''); setDeletionPassword(''); setDeletionConfirmation(''); setSecurityStatus(''); }}><section className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-3">
                <div>
                  <h4 className="text-sm font-bold text-red-800">Xác nhận xóa tài khoản đang đăng nhập</h4>
                  <p className="mt-1 text-xs leading-5 text-red-700">Thao tác này xóa phiên đăng nhập, mật khẩu, PIN và dữ liệu xác thực. Đơn hàng, công nợ, bảng lương và hồ sơ nghiệp vụ được giữ lại theo chính sách lưu trữ.</p>
                </div>
                <form onSubmit={handleDeleteAccount} className="space-y-2">
                  <input aria-label="Mật khẩu hiện tại" disabled={isDeleting} type="password" value={deletionPassword} onChange={event => setDeletionPassword(event.target.value)} className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm outline-none focus:border-red-500" placeholder="Mật khẩu hiện tại" autoComplete="current-password" />
                  {securityStatus && <p role="alert" className="text-sm text-red-700">{securityStatus}</p>}
                  <button type="submit" disabled={isDeleting} className="w-full rounded-lg bg-red-600 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50">{isDeleting ? 'Đang xóa tài khoản...' : 'Xóa vĩnh viễn tài khoản'}</button>
                </form>
                <a className="block text-xs font-semibold text-red-700 underline" href="https://hdconnect.net/xoa-tai-khoan.html" target="_blank" rel="noreferrer">Xem chính sách xóa dữ liệu</a>
              </section></SecurityDialog>}
            </>
          )}
          {securityStatus && <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700" role="status">{securityStatus}</p>}
        </div>
      )}
    </section>
  );
}
