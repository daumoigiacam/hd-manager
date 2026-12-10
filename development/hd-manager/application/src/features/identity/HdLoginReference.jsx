import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, Check, CircleAlert, Fingerprint, LockKeyhole, Phone, WifiOff, Eye, EyeOff, ScanFace, RefreshCw, UserRound, UserRoundPlus } from 'lucide-react';
import { getBiometricAutoLoginProfile, getQuickLoginAvailability, warmIdentityLoginService } from '../../services/identityCenter.js';
import { firebasePhoneOtpEnabled, phoneOtpErrorMessage, sendFirebasePhoneProof, toVietnamSmsPhone } from '../../services/firebasePhoneProof.js';
import './hd-auth-reference.css';

const minPasswordLength = 8;
const recoverAfterLogoutKey = 'hd-password-recovery-requested';

export function requestPasswordRecovery(onLogout) {
  try { sessionStorage.setItem(recoverAfterLogoutKey, '1'); } catch { /* Continue to sign out. */ }
  return onLogout();
}

export function AuthPassword({ label, value, onChange, autoComplete = 'current-password', disabled, invalid, outlined, reveal = true, placeholder }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const RevealIcon = visible ? EyeOff : Eye;
  return <div className="ha-field">
    <label htmlFor={id}>{label}</label>
    <span className="ha-input" data-invalid={invalid} data-outlined={outlined}>
      <input id={id} type={visible ? 'text' : 'password'} value={value} onChange={event => onChange(event.target.value)}
        autoComplete={autoComplete} placeholder={placeholder || (autoComplete === 'new-password' ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu')} aria-invalid={invalid} disabled={disabled} />
      {reveal && <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
        <RevealIcon size={17} />
      </button>}
    </span>
  </div>;
}

export function AuthOtpInput({ value, onChange, disabled, invalid }) {
  return <label className="ha-otp-input" data-invalid={invalid}>
    <span className="sr-only">Mã xác thực 6 chữ số</span>
    <span className="ha-otp-boxes" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => <span key={index} data-filled={Boolean(value[index])} data-active={index === value.length}>{value[index] || ''}</span>)}
    </span>
    <input value={value} onChange={event => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
      aria-invalid={invalid} inputMode="numeric" autoComplete="one-time-code" maxLength={6} disabled={disabled} />
  </label>;
}

export function useSmsProof(transport = sendFirebasePhoneProof) {
  const captcha = useRef(null);
  const pending = useRef(null);
  const operation = useRef(0);
  const cleanup = () => {
    operation.current += 1;
    const old = pending.current;
    pending.current = null;
    void old?.dispose().catch(() => {});
  };
  useEffect(() => cleanup, []);
  return {
    captcha,
    clear: cleanup,
    async send(phone) {
      const previous = pending.current;
      pending.current = null;
      const version = ++operation.current;
      if (previous) await previous.dispose().catch(() => {});
      const next = await transport(phone, captcha.current);
      if (version !== operation.current) {
        await next.dispose().catch(() => {});
        return false;
      }
      pending.current = next;
      return true;
    },
    async verify(code) {
      if (!pending.current) throw Object.assign(new Error('Cần gửi mã trước.'), { code: 'auth/code-expired' });
      const token = await pending.current.confirm(code);
      pending.current = null;
      return token;
    },
  };
}

function localPhone(phone) {
  const value = String(phone ?? '').trim();
  return value.startsWith('+84') ? '0' + value.slice(3) : value;
}

function maskPhone(phone) {
  const local = localPhone(phone);
  return local.length >= 7 ? local.slice(0, 4) + ' ••• ' + local.slice(-3) : '';
}

function useCountdown(until) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!until) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [until]);
  return Math.max(0, Math.ceil((until - now) / 1000));
}

function formatTime(seconds) {
  return [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, '0')).join(':');
}

export function formatAuthPhone(phone) {
  const local = localPhone(phone).replace(/\D/g, '');
  return local.length === 10 ? local.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3') : local;
}

export function AuthBack({ onClick, disabled }) {
  return <button className="ha-back" type="button" aria-label="Quay lại" onClick={onClick} disabled={disabled}><ChevronLeft size={20} /></button>;
}

export function AuthAction({ children, busy, arrow = true, danger = false, type = 'button', ...props }) {
  return <button {...props} className={`ha-primary${danger ? ' ha-danger' : ''}`} type={type}>
    {busy && <span className="ha-spinner" aria-hidden="true" />}{children}
    {arrow && !busy && <span className="ha-primary-arrow"><ArrowRight size={17} /></span>}
  </button>;
}

export function AuthNotice({ title, icon, kind, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className="ha-sheet" data-kind={kind} aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}>
    {icon && <span className="ha-sheet-icon" aria-hidden="true">{icon}</span>}<h2>{title}</h2>{children}
  </dialog>;
}

function PhoneField({ phone, setPhone, disabled, recovery = false }) {
  return <label className="ha-field">
    <span>{recovery ? 'Số điện thoại đã đăng ký' : 'Số điện thoại'}</span>
    <span className="ha-input ha-phone-input" data-outlined="true"><span aria-hidden="true">+84</span>
      <input value={phone} onChange={event => setPhone(event.target.value)}
        onBlur={() => { if (toVietnamSmsPhone(phone)) setPhone(formatAuthPhone(toVietnamSmsPhone(phone))); }} type="tel" inputMode="tel"
        autoComplete="tel-national" placeholder="09xx xxx xxx" maxLength={19} disabled={disabled} />
    </span>
  </label>;
}

export default function HdLoginReference({
  onLogin, onBiometricLogin, onRegister, onCheckRegistrationPhone, onForgotPassword, onCompleteRecovery,
  renderSetup, offlineRestoreError = '', otpEnabled = firebasePhoneOtpEnabled, smsTransport,
}) {
  const [screen, setScreen] = useState(() => {
    try {
      if (sessionStorage.getItem('hd-account-deleted') === '1') return 'deleted';
      if (sessionStorage.getItem(recoverAfterLogoutKey) === '1') return 'recover';
    }
    catch { /* Session storage is optional. */ }
    return 'login';
  });
  useEffect(() => {
    try { sessionStorage.removeItem(recoverAfterLogoutKey); } catch { /* Session storage is optional. */ }
  }, []);
  const [phone, setPhone] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [flow, setFlow] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState('');
  const [consent, setConsent] = useState(false);
  const [code, setCode] = useState('');
  const [smsToken, setSmsToken] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [error, setError] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState('');
  const [setup, setSetup] = useState(null);
  const [quickLogin, setQuickLogin] = useState(null);
  const [resendAt, setResendAt] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [offline, setOffline] = useState(() => navigator.onLine === false);
  const busyRef = useRef(false);
  const sms = useSmsProof(smsTransport);
  const resend = useCountdown(resendAt);
  const lock = useCountdown(lockedUntil);
  const supportPhone = import.meta.env.VITE_HD_SUPPORT_PHONE;
  useEffect(() => {
    let active = true;
    void warmIdentityLoginService();
    void getQuickLoginAvailability().then(result => {
      if (!active || !result.available) return;
      const profile = getBiometricAutoLoginProfile({ manual: true });
      if (result.native && !profile) return;
      setQuickLogin({ ...result, phone: profile?.identifier || '' });
      if (profile?.identifier) setScreen(current => current === 'login' ? 'familiar' : current);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const update = () => setOffline(navigator.onLine === false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const clear = next => {
    sms.clear();
    setPassword(''); setConfirmation(''); setCode(''); setSmsToken(''); setResetToken('');
    setConsent(false); setError(''); setOtpError(false); setSheet(''); setResendAt(0); setScreen(next);
  };

  const run = async work => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setError('');
    try { await work(); }
    catch (problem) { setError(problem?.message || 'Không thể hoàn tất. Vui lòng thử lại.'); }
    finally { busyRef.current = false; setBusy(false); }
  };

  const validatePhone = value => {
    const normalized = toVietnamSmsPhone(value);
    if (!normalized) throw new Error('Nhập số điện thoại di động Việt Nam hợp lệ.');
    return normalized;
  };

  const sendCode = async (intent, number) => {
    if (intent === 'register') {
      let availability;
      try {
        availability = await onCheckRegistrationPhone(number);
      } catch (problem) {
        if (problem?.code === 'ACCOUNT_EXISTS' || problem?.statusCode === 409) {
          clear('register');
          setPhone(formatAuthPhone(number));
          setSheet('exists');
          return;
        }
        throw new Error('Chưa kiểm tra được số điện thoại. Vui lòng thử lại.');
      }
      if (availability?.canSendOtp !== true) throw new Error('Chưa kiểm tra được số điện thoại. Vui lòng thử lại.');
    }
    try {
      if (!(await sms.send(number))) return;
      setVerifiedPhone(number); setFlow(intent); setCode(''); setOtpError(false); setResendAt(Date.now() + 30000); setScreen('otp');
    } catch (problem) { setError(phoneOtpErrorMessage(problem)); }
  };

  const consumeLoginResult = async result => {
    if (result === true || result?.success) {
      if (result?.requiresSetup) setSetup(result);
      return;
    }
    if (result?.code === 'SMS_OTP_REQUIRED') {
      if (!otpEnabled) throw new Error('Xác thực SMS chưa được bật trên bản này.');
      await sendCode('login', validatePhone(result.phone || phone));
      return;
    }
    if (result?.code === 'LOGIN_LOCKED') {
      setLockedUntil(Date.now() + Math.max(0, Number(result.waitSeconds) || 0) * 1000);
      setScreen('locked');
      return;
    }
    if (result?.code === 'ACCOUNT_EXISTS') { setSheet('exists'); return; }
    if (result?.code === 'ACCOUNT_NOT_FOUND') { setPhone(formatAuthPhone(phone)); clear('login'); setSheet('unregistered'); return; }
    if (result?.code === 'LOGIN_REJECTED' && Number.isInteger(result.remaining)) {
      throw new Error(`Sai mật khẩu · còn ${result.remaining} lần thử`);
    }
    throw new Error(result?.message || 'Số điện thoại hoặc mật khẩu không đúng.');
  };

  const startRecovery = () => clear('recover');
  const startFamiliarPassword = () => {
    const saved = quickLogin?.phone || '';
    if (!saved) { clear('login'); return; }
    setPhone(localPhone(saved)); clear('password');
  };
  const biometric = () => run(async () => {
    const result = await onBiometricLogin?.({ manual: true });
    if (result?.success) { if (result.requiresSetup) setSetup(result); return; }
    if (!result?.cancelled) { setSheet('biometric'); setError(result?.message || 'Bạn có thể thử lại hoặc dùng mật khẩu.'); }
  });
  const chooseRecovery = async options => {
    const result = await onForgotPassword(options);
    if (!result?.success || !result.resetToken) throw new Error(result?.message || 'Không thể xác minh để đặt lại mật khẩu.');
    setResetToken(result.resetToken); setPassword(''); setConfirmation(''); setScreen('reset');
  };

  const submit = event => {
    event.preventDefault();
    return run(async () => {
      if (screen === 'login') { validatePhone(phone); setScreen('password'); return; }
      if (screen === 'password') {
        if (password.length < minPasswordLength) throw new Error('Mật khẩu cần ít nhất 8 ký tự.');
        await consumeLoginResult(await onLogin(localPhone(validatePhone(phone)), password));
        return;
      }
      if (screen === 'register' || screen === 'recover') {
        const number = validatePhone(phone);
        if (!otpEnabled) throw new Error('Gửi SMS hiện chưa khả dụng trên bản này. Vui lòng thử lại trên bản có dịch vụ OTP.');
        await sendCode(screen, number);
        return;
      }
      if (screen === 'otp') {
        if (code.length !== 6) throw new Error('Nhập đủ 6 chữ số trong tin nhắn.');
        let proof;
        try { proof = await sms.verify(code); }
        catch (problem) {
          setOtpError(true);
          const invalidCode = ['auth/invalid-verification-code', 'auth/code-expired', 'auth/session-expired'].includes(problem?.code);
          setError(invalidCode ? 'Mã sai hoặc hết hạn' : phoneOtpErrorMessage(problem));
          return;
        }
        if (flow === 'register') { setSmsToken(proof); setScreen('register-details'); }
        if (flow === 'recover') await chooseRecovery({ identifier: localPhone(verifiedPhone), smsToken: proof });
        if (flow === 'login') {
          const result = await onLogin(localPhone(validatePhone(phone)), password, proof);
          if (!result?.success && result?.code !== 'LOGIN_LOCKED') {
            setError(result?.message || 'Không thể xác minh đăng nhập. Vui lòng nhận mã mới.');
            return;
          }
          await consumeLoginResult(result);
        }
        return;
      }
      if (!/[A-Za-zÀ-ỹ]/u.test(password) || !/\d/.test(password) || password.length < minPasswordLength) {
        throw new Error('Mật khẩu cần ít nhất 8 ký tự, có chữ cái và chữ số.');
      }
      if (screen === 'register-details') {
        if (!name.trim() || !consent) throw new Error('Nhập tên và xác nhận điều khoản để tiếp tục.');
        if (!smsToken || !verifiedPhone) throw new Error('Vui lòng xác minh số điện thoại.');
        const number = verifiedPhone;
        const result = await onRegister(name.trim(), localPhone(number), password, name.trim(), smsToken);
        if (!result?.success) {
          if (result?.statusCode === 409) { setSheet('exists'); return; }
          throw new Error(result?.message || 'Không thể tạo tài khoản.');
        }
        if (result.requiresSetup) setSetup(result);
        return;
      }
      if (screen === 'reset') {
        if (!resetToken || !verifiedPhone) throw new Error('Vui lòng xác nhận mã OTP trước.');
        if (password !== confirmation) throw new Error('Mật khẩu mới chưa khớp.');
        const result = await onCompleteRecovery({ resetToken, password, identifier: localPhone(verifiedPhone) });
        if (!result?.success) throw new Error(result?.message || 'Không thể lưu mật khẩu mới.');
        setResetToken(''); setPassword(''); setConfirmation(''); setScreen('reset-done');
      }
    });
  };

  const title = ({
    login: 'Đăng nhập', password: 'Mật khẩu', register: 'Tạo tài khoản', 'register-details': 'Bước cuối',
    recover: 'Quên mật khẩu', otp: 'Nhập mã', reset: 'Mật khẩu mới', locked: 'Tạm khóa đăng nhập',
    familiar: 'Chào mừng trở lại', 'reset-done': 'Đã đổi mật khẩu', deleted: 'Đã xóa tài khoản',
  })[screen];
  const action = ({
    login: 'Tiếp tục', password: error ? 'Thử lại' : 'Đăng nhập', register: 'Gửi mã xác thực',
    recover: 'Gửi mã xác thực', otp: 'Xác nhận', 'register-details': 'Hoàn tất',
    reset: 'Lưu mật khẩu',
  })[screen];
  const phoneScreen = ['login', 'register', 'recover'].includes(screen);
  const back = () => {
    if (screen === 'otp' && flow !== 'login') clear(flow);
    else if (screen === 'register-details') clear('register');
    else if (screen === 'reset') clear('recover');
    else clear('login');
  };


  const HeroBiometricIcon = quickLogin?.native && /face id|khuôn mặt/iu.test(quickLogin.label || '') ? ScanFace : Fingerprint;
  const biometricLabel = HeroBiometricIcon === ScanFace ? 'Face ID' : quickLogin?.native ? 'sinh trắc học' : 'Passkey';
  const openSupport = (className = 'ha-text') => supportPhone
    ? <a className={className} href={'tel:' + supportPhone}><Phone size={17} />Gọi hỗ trợ</a>
    : <button type="button" className={className} onClick={() => setSheet('support')}><Phone size={17} />Gọi hỗ trợ</button>;
  const resetOtpInput = () => {
    setCode(''); setError(''); setOtpError(false);
    document.getElementById('hd-login-otp')?.querySelector('input')?.focus();
  };

  if (setup) return renderSetup(setup);
  return <main className="ha-shell" data-auth-screen={offline ? 'offline' : screen} data-account-notice={sheet === 'exists' || sheet === 'unregistered'}>
    {offline ? <section className="ha-frame">
      <header><AuthBack onClick={() => { clear('login'); setOffline(false); }} /></header>
      <div className="ha-body ha-hero">
        <span className="ha-hero-icon ha-neutral"><WifiOff size={39} /></span>
        <h1>Mất kết nối</h1><p>Kiểm tra Wi-Fi hoặc 4G</p>
      </div>
      <footer className="ha-footer"><AuthAction arrow={false} onClick={() => setOffline(navigator.onLine === false)}><RefreshCw size={19} />Thử lại</AuthAction></footer>
    </section> : <form className="ha-frame" onSubmit={submit} aria-busy={busy}>
      {['password','register','recover','otp','register-details','reset','locked'].includes(screen) && sheet !== 'exists' &&
        <header><AuthBack onClick={back} disabled={busy} /></header>}
      <div className={['familiar','locked','reset-done','deleted'].includes(screen) ? 'ha-body ha-hero' : 'ha-body'}>
        {screen === 'familiar' && <span className="ha-hero-icon"><HeroBiometricIcon size={41} /></span>}
        {screen === 'locked' && <span className="ha-hero-icon ha-danger"><LockKeyhole size={37} /></span>}
        {['reset-done','deleted'].includes(screen) && <span className={`ha-hero-icon${screen === 'deleted' ? ' ha-neutral' : ''}`}><Check size={40} strokeWidth={3} /></span>}
        <h1>{title}</h1>
        {screen === 'deleted' && <p>Hẹn gặp lại bạn</p>}
        {offlineRestoreError && <p className="ha-error" role="alert">{offlineRestoreError}</p>}
        {phoneScreen && (sheet === 'exists' || sheet === 'unregistered' ? <div className="ha-input ha-notice-phone">{formatAuthPhone(phone)}</div> : <PhoneField phone={phone} setPhone={value => { setPhone(value); setError(''); }} disabled={busy} recovery={screen === 'recover'} />)}
        {['password','familiar'].includes(screen) && <div className="ha-phone-chip">
          <strong>{screen === 'familiar' ? maskPhone(quickLogin?.phone) : formatAuthPhone(phone)}</strong>
          {!busy && <button type="button" onClick={() => clear('login')}>Đổi</button>}
        </div>}
        {screen === 'password' && <>
          <AuthPassword label="Mật khẩu" value={password} onChange={value => { setPassword(value); setError(''); }}
            disabled={busy} reveal={!busy} invalid={Boolean(error)} outlined={!busy} />
          {error && !sheet && <p className="ha-error" role="alert"><CircleAlert size={15} />{error}</p>}
          {!busy && <button className="ha-text ha-right" type="button" onClick={startRecovery}>Quên mật khẩu?</button>}
        </>}
        {screen === 'otp' && <>
          <p className="ha-otp-destination">Gửi tới <strong>{formatAuthPhone(verifiedPhone)}</strong></p>
          <div id="hd-login-otp"><AuthOtpInput value={code} onChange={value => { setCode(value); setError(''); setOtpError(false); }}
            disabled={busy} invalid={otpError} /></div>
          <div className="ha-otp-tools">
            {otpError ? <p className="ha-error" role="alert"><CircleAlert size={15} />{error}</p> : openSupport()}
            <button className="ha-text" type="button" disabled={busy || resend > 0} onClick={() => run(() => {
              setOtpError(false);
              return sendCode(flow, verifiedPhone);
            })}>{resend ? <>Gửi lại sau <strong>{formatTime(resend)}</strong></> : <><RefreshCw size={13} />Gửi lại</>}</button>
          </div>
        </>}
        {screen === 'register-details' && <>
          <label className="ha-field"><span>Tên của bạn hoặc tên quán</span><span className="ha-input">
            <input value={name} onChange={event => setName(event.target.value)} placeholder="VD: Quán vịt quay Cô Ba" maxLength={160} autoComplete="organization" disabled={busy} /></span></label>
          <AuthPassword label="Đặt mật khẩu" value={password} onChange={setPassword} autoComplete="new-password" disabled={busy} outlined />
        </>}
        {screen === 'reset' && <>
          <AuthPassword label="Mật khẩu mới" value={password} onChange={setPassword} autoComplete="new-password" disabled={busy} outlined />
          <AuthPassword label="Nhập lại" value={confirmation} onChange={setConfirmation} autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới" reveal={false} disabled={busy} />
          <div className="ha-checks">{[[password.length >= minPasswordLength, '8+ ký tự'], [/\d/.test(password), 'Có chữ số'], [password && password === confirmation, 'Trùng khớp']].map(([valid, label]) =>
            <span key={label} data-valid={Boolean(valid)}>{valid && <Check size={13} />}{label}</span>)}</div>
        </>}
        {screen === 'locked' && <><p>Đã nhập sai mật khẩu nhiều lần</p><strong className="ha-countdown">{formatTime(lock)}</strong></>}
        {error && !sheet && screen !== 'password' && !otpError && <p className="ha-error" role="alert"><CircleAlert size={15} />{error}</p>}
        {screen === 'register-details' && <label className="ha-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
          <span>Tôi đồng ý với <a href="/terms.html" target="_blank" rel="noreferrer">Điều khoản</a> và <a href="/privacy.html" target="_blank" rel="noreferrer">Chính sách xử lý dữ liệu cá nhân</a> của HD.</span></label>}
        <div ref={sms.captcha} className="ha-captcha" />
      </div>
      <footer className="ha-footer">
        {action && (screen === 'otp' && otpError ? <AuthAction onClick={resetOtpInput}>Nhập lại</AuthAction>
          : <AuthAction type="submit" busy={busy} disabled={busy}>
            {busy ? (screen === 'password' ? 'Đang đăng nhập…' : 'Đang xử lý…') : action}
          </AuthAction>)}
        {screen === 'locked' && <>
          <AuthAction onClick={lock ? startRecovery : () => clear('password')}>{lock ? 'Đặt lại mật khẩu' : 'Thử lại'}</AuthAction>
          {openSupport('ha-secondary')}
        </>}
        {screen === 'reset-done' && <AuthAction onClick={() => clear('password')}>Vào app</AuthAction>}
        {screen === 'deleted' && <AuthAction onClick={() => {
          try { sessionStorage.removeItem('hd-account-deleted'); } catch { /* Continue to login. */ }
          clear('login');
        }}>Về đăng nhập</AuthAction>}
        {screen === 'familiar' && <>
          <AuthAction arrow={false} disabled={busy} onClick={biometric}><HeroBiometricIcon size={19} />Đăng nhập bằng {biometricLabel}</AuthAction>
          <button type="button" className="ha-text" disabled={busy} onClick={startFamiliarPassword}>Dùng mật khẩu</button>
        </>}
        {screen === 'login' && quickLogin && <button type="button" className="ha-text" disabled={busy} onClick={biometric}>Đăng nhập bằng {biometricLabel}</button>}
        {['login','password'].includes(screen) && !busy && !error && <small>Chưa có tài khoản? <button type="button" className="ha-text" onClick={() => clear('register')}>Đăng ký</button></small>}
        {screen === 'register' && <small>Đã có tài khoản? <button type="button" className="ha-text" onClick={() => clear('login')} disabled={busy}>Đăng nhập</button></small>}
        {screen === 'recover' && <button type="button" className="ha-text" disabled={busy} onClick={() => clear('login')}>Quay lại đăng nhập</button>}
      </footer>
    </form>}
    {sheet && <AuthNotice kind={sheet}
      icon={sheet === 'exists' ? <UserRound size={29} /> : sheet === 'unregistered' ? <UserRoundPlus size={29} /> : sheet === 'biometric' ? <HeroBiometricIcon size={29} /> : <Phone size={26} />}
      title={{ exists: 'Số đã có tài khoản', unregistered: 'Số chưa có tài khoản', biometric: 'Chưa nhận ra bạn', support: 'Hỗ trợ đăng nhập' }[sheet]}
      onClose={() => { setSheet(''); setError(''); }}>
      {sheet === 'exists' && <><p>{formatAuthPhone(phone)}</p><AuthAction onClick={() => clear('login')}>Đăng nhập</AuthAction>
        <button className="ha-secondary" type="button" onClick={startRecovery}>Quên mật khẩu</button></>}
      {sheet === 'unregistered' && <><p>{formatAuthPhone(phone)}</p><AuthAction onClick={() => clear('register')}>Đăng ký ngay</AuthAction>
        <button className="ha-secondary" type="button" onClick={() => { clear('login'); setPhone(''); }}>Nhập số khác</button></>}
      {sheet === 'biometric' && <><p>{error}</p><AuthAction arrow={false} onClick={() => { setSheet(''); biometric(); }}>Thử lại</AuthAction>
        <button className="ha-text" type="button" onClick={startFamiliarPassword}>Dùng mật khẩu</button></>}
      {sheet === 'support' && <><p>Nếu còn đăng nhập, bạn có thể xác minh số điện thoại trong mục Bảo mật để dùng khi cần đặt lại mật khẩu.</p>
        <AuthAction arrow={false} onClick={() => { setSheet(''); setError(''); }}>Đóng</AuthAction></>}
    </AuthNotice>}
  </main>;
}
