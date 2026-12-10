import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, Check, ChevronDown, ChevronRight, ChevronUp, Grip, Lock, LogOut, Monitor, ScanFace, ShieldCheck, Smartphone, Trash2, X } from 'lucide-react';
import { AuthAction, AuthBack, AuthNotice, AuthPassword, formatAuthPhone, requestPasswordRecovery } from './HdLoginReference.jsx';
import { firebasePhoneOtpEnabled } from '../../services/firebasePhoneProof.js';
import PhoneSecurityEditor from './PhoneSecurityEditor.jsx';
import { PinKeypad } from './PinKeypad.jsx';
import PasskeySettings from './PasskeySettings.jsx';
import SecurityDialog from './SecurityDialog.jsx';
import { normalizeAccountDeletionConfirmation, validateAccountDeletion } from './accountDeletion.js';
import { getBiometricAutoLoginProfile, getIdentityAccountScope } from '../../services/identityCenter.js';

function SecurityIcon({ icon: Icon, tone }) {
  return <span className="hs-row-icon" data-tone={tone} aria-hidden="true"><Icon size={20} /></span>;
}

export default function IdentitySecurityCenter({
  standalone = false,
  embedded = false,
  identityApi,
  identityUser,
  vpsMode = false,
  onGetIdentityToken,
  onLogout,
  onBack,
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
  useEffect(() => {
    if (!embedded) return;
    const openAudit = () => { setSecurityStatus(''); setActiveEditor('audit'); };
    window.addEventListener('hd-settings-security-audit', openAudit);
    return () => window.removeEventListener('hd-settings-security-audit', openAudit);
  }, [embedded]);
  const showSmsOption = !vpsMode && firebasePhoneOtpEnabled && typeof identityPhoneSecurity === 'function';
  const [showEnrollment, setShowEnrollment] = useState(false);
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
      setShowEnrollment(false);
      await refreshSecurityData();
      setSecurityStatus(!biometricEnabled ? 'Đã bật sinh trắc học trên thiết bị này.' : 'Đã tắt sinh trắc học trên thiết bị này.');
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

  const closeEditor = () => { setActiveEditor(''); setSecurityStatus(''); };
  const score = smsStatus.enabled ? 100 : smsStatus.verified ? 80 : 60;
  const otherDevices = devices.filter(item => item.deviceId !== device.deviceId && !item.revokedAt).length;
  const accountLabel = vpsMode ? identityUser?.email : formatAuthPhone(identityUser?.phone);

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
              {!embedded && <><div className="hs-top">
                {onBack && <AuthBack onClick={onBack} />}
                <h1 className="hs-title">Bảo mật tài khoản</h1>
                <button type="button" className="ha-back hs-notifications" aria-label="Lịch sử bảo mật" onClick={() => { setSecurityStatus(''); setActiveEditor('audit'); }}>
                  <Bell size={20} />{auditEntries.length > 0 && <b aria-hidden="true">{auditEntries.length > 9 ? '9+' : auditEntries.length}</b>}
                </button>
              </div></>}
              {showSmsOption && <div className="hs-score">
                <span className="hs-score-ring" style={{ '--hs-score': score + '%' }}><span>{score}%</span></span>
                <div><strong>{score >= 80 ? 'An toàn' : 'Bảo vệ cơ bản'}</strong>
                  <small>{smsStatus.enabled ? 'Đã bật xác thực 2 lớp' : smsStatus.verified ? 'Bật xác thực 2 lớp để đạt 100%' : 'Xác minh số điện thoại để tăng bảo mật'}</small></div>
              </div>}
              <h2 className="hs-label">Đăng nhập</h2>
              <div className="hs-card">
                <div className="hs-row"><SecurityIcon icon={Smartphone} /><strong>{accountLabel || 'Chưa cập nhật'}</strong>
                  {smsStatus.verified ? <small className="hs-badge">✓ Đã xác minh</small> : showSmsOption && <button type="button" className="ha-text"
                    disabled={!smsStatus.phone || isLoading} onClick={() => setActiveEditor('verify-phone')}>Xác minh số</button>}</div>
                <button className="hs-row" type="button" onClick={() => { setSecurityStatus(''); setActiveEditor('password'); }}><SecurityIcon icon={Lock} tone="blue" /><strong>Đổi mật khẩu</strong><ChevronRight size={16} /></button>
                {vpsMode && <button className="hs-row" type="button" onClick={() => { resetEmailChangeState(); setActiveEditor('email-start'); }}><SecurityIcon icon={Smartphone} /><strong>Đổi email</strong><ChevronRight size={16} /></button>}
                {!vpsMode && <button className="hs-row" type="button" onClick={() => {
                  setPinStep(0); setCurrentPin(''); setNewPin(''); setNewPinConfirm(''); setSecurityStatus(''); setActiveEditor('pin');
                }}><SecurityIcon icon={Grip} tone="gold" /><strong>Đổi mã PIN</strong><ChevronRight size={16} /></button>}
              </div>
              <h2 className="hs-label">Bảo vệ</h2>
              <div className="hs-card">
                {!vpsMode && <div className="hs-row"><SecurityIcon icon={ScanFace} /><strong>Face ID / vân tay</strong>
                  {quickLogin.native ? <input className="hs-switch" type="checkbox" role="switch" aria-label="Đăng nhập bằng sinh trắc học" checked={biometricEnabled}
                    disabled={isLoading || (!biometricEnabled && !quickLogin.available)} onChange={() => biometricEnabled ? void toggleBiometric() : setShowEnrollment(true)} /> :
                    <button type="button" className="ha-text" disabled={!quickLogin.available} onClick={() => setActiveEditor('biometric')}>Passkey</button>}</div>}
                {showSmsOption && <button className="hs-row" type="button" disabled={!smsStatus.phone || isLoading} onClick={() => setActiveEditor('sms')}>
                  <SecurityIcon icon={ShieldCheck} tone="blue" /><strong>Xác thực 2 lớp (OTP)</strong>
                  <span className="hs-switch-button" data-on={smsStatus.enabled} aria-hidden="true" />
                  <span className="sr-only">{smsStatus.enabled ? 'Đang bật' : 'Đang tắt'}</span></button>}
                <label className="hs-row"><SecurityIcon icon={BellRing} tone="gold" /><strong>Cảnh báo đăng nhập lạ</strong>
                  <input type="checkbox" className="hs-switch" role="switch" checked={showLoginAlerts} onChange={event => setShowLoginAlerts(event.target.checked)} /></label>
                {showLoginAlerts && otherDevices > 0 && <div className="hs-device-notice">Có thiết bị khác đã đăng nhập. Xem trong Thiết bị tin cậy.</div>}
              </div>
              <h2 className="hs-label">Thiết bị</h2>
              <div className="hs-card">
                <button className="hs-row" type="button" onClick={() => { setSecurityStatus(''); setActiveEditor('devices'); }}>
                  <SecurityIcon icon={Smartphone} tone="gray" /><strong>Thiết bị tin cậy<small>Máy này{otherDevices ? ` và ${otherDevices} máy khác` : ''}</small></strong><ChevronRight size={16} /></button>
                <button className="hs-row" type="button" disabled={isLoading} onClick={onLogout}>
                  <SecurityIcon icon={LogOut} tone="red" /><strong>Đăng xuất máy này</strong><ChevronRight size={16} /></button>
              </div>
              {!vpsMode && <button className="hs-row hs-card hs-delete" type="button" disabled={isLoading || isDeleting} onClick={() => {
                setSecurityStatus(''); setDeleteAcknowledged(false); setDeletionPassword(''); setDeletionConfirmation(''); setActiveEditor('delete-warning');
              }}><SecurityIcon icon={Trash2} tone="red" /><strong>Xóa tài khoản</strong><ChevronRight size={16} /></button>}
              {showEnrollment && <AuthNotice kind="enroll" title={/face id/iu.test(quickLogin.label || '') ? 'Bật Face ID?' : 'Bật sinh trắc học?'} icon={<ScanFace size={30} />}
                onClose={() => { if (!isLoading) setShowEnrollment(false); }}>
                <p>Lần sau đăng nhập chỉ cần một chạm.</p>
                {securityStatus && <p role="alert" className="ha-error">{securityStatus}</p>}
                <AuthAction arrow={false} disabled={isLoading} busy={isLoading} onClick={toggleBiometric}>{isLoading ? 'Đang xác thực…' : (/face id/iu.test(quickLogin.label || '') ? 'Bật Face ID' : 'Bật sinh trắc học')}</AuthAction>
                <button type="button" className="ha-text" disabled={isLoading} onClick={() => setShowEnrollment(false)}>Để sau</button>
              </AuthNotice>}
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
              {activeEditor === 'password' && <SecurityDialog screen="password" title="Đổi mật khẩu" busy={isLoading} onClose={() => {
                closeEditor(); setCurrentPassword(''); setNewPassword(''); setNewPasswordConfirm('');
              }}>
                <form className="hs-form" onSubmit={runSensitiveUpdate}>
                  <AuthPassword label="Mật khẩu hiện tại" value={currentPassword} onChange={setCurrentPassword} disabled={isLoading} reveal={false} />
                  <AuthPassword label="Mật khẩu mới" value={newPassword} onChange={setNewPassword} autoComplete="new-password" disabled={isLoading} outlined />
                  <AuthPassword label="Nhập lại mật khẩu mới" value={newPasswordConfirm} onChange={setNewPasswordConfirm}
                    autoComplete="new-password" placeholder="Nhập lại" reveal={false} disabled={isLoading} />
                  <div className="ha-checks">{[[newPassword.length >= 8, '8+ ký tự'], [/\d/.test(newPassword), 'Có chữ số'],
                    [newPassword && newPassword !== currentPassword, 'Khác mật khẩu cũ']].map(([valid, label]) =>
                    <span key={label} data-valid={Boolean(valid)}>{valid && <Check size={13} />}{label}</span>)}</div>
                  {securityStatus && <p role="alert" className="ha-error">{securityStatus}</p>}
                  <div className="hs-actions">
                    <AuthAction type="submit" disabled={isLoading} busy={isLoading}>{isLoading ? 'Đang lưu…' : 'Lưu thay đổi'}</AuthAction>
                    <button type="button" className="ha-text" onClick={() => vpsMode ? onLogout?.() : requestPasswordRecovery(onLogout)}
                      disabled={isLoading || !onLogout}>Quên mật khẩu hiện tại?</button>
                  </div>
                </form>
              </SecurityDialog>}
              {activeEditor === 'pin' && <SecurityDialog screen="pin" title={['Mã PIN hiện tại','Mã PIN mới','Nhập lại PIN mới'][pinStep]}
                header={<p className="hs-progress">{pinStep + 1} / 3</p>} busy={isLoading} onClose={() => {
                  if (pinStep > 0) { setPinStep(pinStep - 1); setSecurityStatus(''); return; }
                  closeEditor(); setCurrentPin(''); setNewPin(''); setNewPinConfirm('');
                }}>
                <form className="hs-form" onSubmit={event => {
                  if (pinStep === 2) return runSensitiveUpdate(event);
                  event.preventDefault(); setPinStep(pinStep + 1); setSecurityStatus('');
                }}>
                  <PinKeypad value={[currentPin, newPin, newPinConfirm][pinStep]} onChange={[setCurrentPin, setNewPin, setNewPinConfirm][pinStep]} disabled={isLoading}>
                    {securityStatus && <p role="alert" className="ha-error">{securityStatus}</p>}
                  </PinKeypad>
                  {[currentPin, newPin, newPinConfirm][pinStep].length === 6 && <AuthAction type="submit" disabled={isLoading}
                    busy={isLoading}>{pinStep === 2 ? 'Lưu mã PIN' : 'Tiếp tục'}</AuthAction>}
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
              {activeEditor === 'devices' && <SecurityDialog screen="devices" title="Thiết bị tin cậy" busy={isLoading} onClose={closeEditor}>
                <div className="hs-form">
                  <div className="hs-card">
                    {devices.length ? devices.map(item => {
                      const current = item.deviceId === device.deviceId;
                      const icon = /web|desktop/iu.test(item.platform || '') ? Monitor : Smartphone;
                      return <div className="hs-row" key={item.deviceId}>
                        <SecurityIcon icon={icon} tone={current ? 'dark' : 'gray'} />
                        <strong>{item.name || 'Thiết bị'}<small>{current ? 'Đang dùng' : formatAuditTime(item.lastLoginAt)}</small></strong>
                        {item.revokedAt ? <small>Đã thu hồi</small> : current ? <span className="hs-badge">Máy này</span> :
                          <button aria-label={`Thu hồi ${item.name || 'thiết bị'}`} type="button" disabled={isLoading}
                            onClick={() => revokeDevice(item.deviceId)} className="hs-device-remove"><X size={18} /></button>}
                      </div>;
                    }) : <p className="hs-row hs-caption">Chưa có thiết bị tin cậy.</p>}
                  </div>
                  {securityStatus && <p role="status" className="hs-caption">{securityStatus}</p>}
                  <div className="hs-actions">
                    {!vpsMode && !devices.some(item => item.deviceId === device.deviceId && item.trusted && !item.revokedAt) &&
                      <button type="button" className="ha-text" disabled={isLoading} onClick={registerCurrentDevice}>Tin cậy máy này</button>}
                    <button type="button" onClick={() => revokeDevice('', true)} disabled={isLoading || !devices.length} className="ha-secondary hs-secondary-danger">
                      <LogOut size={17} />Đăng xuất tất cả thiết bị
                    </button>
                  </div>
                </div>
              </SecurityDialog>}
              {activeEditor === 'audit' && <SecurityDialog screen="audit" title="Lịch sử bảo mật" busy={isLoading} onClose={closeEditor}>
                <div className="hs-form">
                  <div className="hs-audit">
                    {auditEntries.length ? auditEntries.slice(0, 8).map(entry => (
                      <div className="hs-audit-log" key={entry.id}>
                        <strong>{String(entry.action || '').replace(/_/g, ' ')}</strong><time>{formatAuditTime(entry.createdAt)}</time>
                      </div>
                    )) : <p className="hs-caption">Chưa có nhật ký bảo mật.</p>}
                  </div>
                  <div className="hs-actions"><button type="button" className="ha-secondary" disabled={isLoading} onClick={refreshSecurityData}>Làm mới</button></div>
                </div>
              </SecurityDialog>}
              {activeEditor === 'delete-warning' && !vpsMode && <SecurityDialog screen="delete-warning" title="Xóa tài khoản?" onClose={closeEditor}>
                <div className="hs-form">
                  <p className="hs-caption">Những dữ liệu sau sẽ bị xóa:</p>
                  <div className="hs-card hs-loss">
                    {['Thông tin đăng nhập', 'Mật khẩu và mã PIN', 'Quyền truy cập tài khoản'].map(label =>
                      <div key={label}><span className="hs-loss-icon"><X size={15} /></span>{label}</div>)}
                  </div>
                  <p className="hs-caption">Hóa đơn và hồ sơ nghiệp vụ được giữ theo chính sách lưu trữ.</p>
                  <div className="hs-actions">
                    <label className="ha-consent"><input type="checkbox" checked={deleteAcknowledged} onChange={event => setDeleteAcknowledged(event.target.checked)} />
                      Tôi hiểu và muốn xóa</label>
                    <AuthAction danger disabled={!deleteAcknowledged} onClick={() => {
                      setDeletionConfirmation('XOA TAI KHOAN'); setActiveEditor('delete');
                    }}>Tiếp tục</AuthAction>
                    <button type="button" className="ha-secondary" onClick={closeEditor}>Giữ lại tài khoản</button>
                  </div>
                </div>
              </SecurityDialog>}
              {activeEditor === 'delete' && !vpsMode && <SecurityDialog screen="delete" title="Xác nhận xóa" busy={isDeleting} onClose={() => {
                setActiveEditor('delete-warning'); setDeletionPassword(''); setSecurityStatus('');
              }}>
                <form onSubmit={handleDeleteAccount} className="hs-form">
                  {accountLabel && <strong className="ha-phone-chip">{accountLabel}</strong>}
                  <AuthPassword label="Mật khẩu hiện tại" value={deletionPassword} onChange={setDeletionPassword} disabled={isDeleting} outlined />
                  {securityStatus && <p role="alert" className="ha-error">{securityStatus}</p>}
                  <div className="hs-actions">
                    <AuthAction type="submit" aria-label="Xóa vĩnh viễn tài khoản" danger arrow={false} disabled={isDeleting} busy={isDeleting}>
                      {isDeleting ? 'Đang xóa tài khoản…' : 'Xóa vĩnh viễn'}
                    </AuthAction>
                    <button type="button" className="ha-text" disabled={isDeleting} onClick={() => {
                      closeEditor(); setDeletionPassword(''); setDeletionConfirmation('');
                    }}>Hủy</button>
                  </div>
                </form>
              </SecurityDialog>}
            </>
          )}
          {securityStatus && !activeEditor && !showEnrollment && <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700" role="status">{securityStatus}</p>}
        </div>
      )}
    </section>
  );
}
