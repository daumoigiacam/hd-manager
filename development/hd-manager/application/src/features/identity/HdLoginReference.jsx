import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, Check, Fingerprint, LockKeyhole, Phone, WifiOff, Eye, EyeOff } from 'lucide-react';
import { getBiometricAutoLoginProfile, getQuickLoginAvailability, warmIdentityLoginService } from '../../services/identityCenter.js';
import { firebasePhoneOtpEnabled, phoneOtpErrorMessage, sendFirebasePhoneProof, toVietnamSmsPhone } from '../../services/firebasePhoneProof.js';
import './hd-auth-reference.css';

const logo = '/brand/hd-manager-logo-compact.png?v=20261128-logo3';
const minPasswordLength = 8;

export function AuthPassword({ label, value, onChange, autoComplete = 'current-password', disabled }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const RevealIcon = visible ? EyeOff : Eye;
  return <div className="ha-field">
    <label htmlFor={id}>{label}</label>
    <span className="ha-input">
      <input id={id} type={visible ? 'text' : 'password'} value={value} onChange={event => onChange(event.target.value)}
        autoComplete={autoComplete} placeholder={autoComplete === 'new-password' ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu'} disabled={disabled} />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
        <RevealIcon size={17} />
      </button>
    </span>
  </div>;
}

export function AuthOtpInput({ value, onChange, disabled }) {
  return <label className="ha-otp-input">
    <span className="sr-only">Mã xác thực 6 chữ số</span>
    <span className="ha-otp-boxes" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => <span key={index} data-active={index === value.length}>{value[index] || ''}</span>)}
    </span>
    <input value={value} onChange={event => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
      inputMode="numeric" autoComplete="one-time-code" maxLength={6} disabled={disabled} />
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
  return phone?.startsWith('+84') ? '0' + phone.slice(3) : phone || '';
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

function NoticeSheet({ title, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className="ha-sheet" aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}>
    <h2>{title}</h2>{children}
  </dialog>;
}

function PhoneField({ phone, setPhone, disabled, recovery = false }) {
  return <label className="ha-field">
    <span>{recovery ? 'Số điện thoại đã đăng ký' : 'Số điện thoại'}</span>
    <span className="ha-input ha-phone-input"><span aria-hidden="true">+84</span>
      <input value={phone} onChange={event => setPhone(event.target.value)} type="tel" inputMode="tel"
        autoComplete="tel-national" placeholder="Nhập số điện thoại" maxLength={19} disabled={disabled} />
    </span>
  </label>;
}

export default function HdLoginReference({
  onLogin, onBiometricLogin, onRegister, onCheckRegistrationPhone, onForgotPassword, onCompleteRecovery,
  renderSetup, offlineRestoreError = '', otpEnabled = firebasePhoneOtpEnabled, smsTransport,
}) {
  const [screen, setScreen] = useState(() => {
    try { if (sessionStorage.getItem('hd-account-deleted') === '1') return 'deleted'; }
    catch { /* Session storage is optional. */ }
    return 'login';
  });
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
    setConsent(false); setError(''); setSheet(''); setResendAt(0); setScreen(next);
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
          setPhone(localPhone(number));
          setSheet('exists');
          return;
        }
        throw new Error('Chưa kiểm tra được số điện thoại. Vui lòng thử lại.');
      }
      if (availability?.canSendOtp !== true) throw new Error('Chưa kiểm tra được số điện thoại. Vui lòng thử lại.');
    }
    try {
      if (!(await sms.send(number))) return;
      setVerifiedPhone(number); setFlow(intent); setCode(''); setResendAt(Date.now() + 30000); setScreen('otp');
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
    if (result?.code === 'LOGIN_REJECTED' && Number.isInteger(result.remaining)) {
      throw new Error(`Số điện thoại hoặc mật khẩu không đúng · còn ${result.remaining} lần thử`);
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
        try { proof = await sms.verify(code); } catch (problem) { setError(phoneOtpErrorMessage(problem)); return; }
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
    login: 'Tiếp tục', password: 'Đăng nhập', register: 'Gửi mã OTP',
    recover: 'Gửi mã OTP', otp: 'Xác nhận', 'register-details': 'Hoàn tất',
    reset: 'Lưu mật khẩu',
  })[screen];
  const phoneScreen = ['login', 'register', 'recover'].includes(screen);
  const back = () => {
    if (screen === 'otp' && flow !== 'login') clear(flow);
    else if (screen === 'register-details') clear('register');
    else if (screen === 'reset') clear('recover');
    else clear('login');
  };

  if (setup) return renderSetup(setup);
  if (offline) return <main className="ha-shell" data-auth-screen="offline"><section className="ha-frame">
    <div className="ha-body ha-hero"><span className="ha-hero-icon"><WifiOff size={32} /></span>
      <h1>Mất kết nối</h1><p>Kiểm tra Wi-Fi hoặc dữ liệu di động.</p></div>
    <footer className="ha-footer"><button type="button" className="ha-primary" onClick={() => setOffline(navigator.onLine === false)}>Thử lại</button></footer>
  </section></main>;
  return <main className="ha-shell" data-auth-screen={screen}>
    <form className="ha-frame" onSubmit={submit}>
      <header className="ha-top">
        {['login','familiar','reset-done','deleted'].includes(screen) ? <span /> :
          <button className="ha-icon" type="button" aria-label="Quay lại" onClick={back} disabled={busy}><ChevronLeft size={19} /></button>}
        <span className="ha-brand"><img src={logo} alt="HD Manager" />HD</span>
        {supportPhone ? <a href={'tel:' + supportPhone} aria-label="Gọi hỗ trợ" className="ha-icon"><Phone size={17} /></a> :
          <button type="button" className="ha-icon" aria-label="Hỗ trợ" onClick={() => setSheet('support')}><Phone size={17} /></button>}
      </header>
      <div className={'ha-body' + (['familiar','locked','reset-done','deleted'].includes(screen) ? ' ha-hero' : '')}>
        {screen === 'familiar' && <img className="ha-hero-logo" src={logo} alt="" />}
        {screen === 'locked' && <span className="ha-hero-icon ha-danger"><LockKeyhole size={30} /></span>}
        {['reset-done','deleted'].includes(screen) && <span className="ha-hero-icon"><Check size={34} /></span>}
        <h1>{title}</h1>
        {offlineRestoreError && <p className="ha-error" role="alert">{offlineRestoreError}</p>}
        {screen === 'recover' && <p className="ha-flow-intro">Nhập số điện thoại đã đăng ký để nhận mã OTP đặt lại mật khẩu.</p>}
        {screen === 'register' && <p className="ha-flow-intro">Xác minh số điện thoại bằng mã OTP để tạo tài khoản.</p>}
        {phoneScreen && <PhoneField phone={phone} setPhone={value => { setPhone(value); setError(''); }} disabled={busy} recovery={screen === 'recover'} />}
        {['password','familiar'].includes(screen) && <div className="ha-phone-chip">
          <strong>{screen === 'familiar' ? maskPhone(quickLogin?.phone) : localPhone(phone)}</strong>
          <button type="button" onClick={() => clear('login')} disabled={busy}>Đổi</button>
        </div>}
        {screen === 'password' && <>
          <AuthPassword label="Mật khẩu" value={password} onChange={setPassword} disabled={busy} />
          <button className="ha-text ha-right" type="button" onClick={startRecovery} disabled={busy}>Quên mật khẩu?</button>
        </>}
        {screen === 'otp' && <>
          <div className="ha-otp-destination">
            <p>Nhập mã 6 chữ số đã gửi qua SMS tới <strong>{localPhone(verifiedPhone)}</strong>.</p>
            {flow !== 'login' && <button className="ha-text" type="button" onClick={() => clear(flow)} disabled={busy}>Đổi số</button>}
          </div>
          <AuthOtpInput value={code} onChange={value => { setCode(value); setError(''); }} disabled={busy} />
          <div className="ha-between"><span>Chưa nhận được?</span><button className="ha-text" type="button"
            disabled={busy || resend > 0} onClick={() => run(() => sendCode(flow, verifiedPhone))}>
            {resend ? 'Gửi lại sau ' + formatTime(resend) : 'Gửi lại'}</button></div>
        </>}
        {screen === 'register-details' && <>
          <label className="ha-field"><span>Tên của bạn hoặc tên quán</span><span className="ha-input">
            <input value={name} onChange={event => setName(event.target.value)} placeholder="VD: Quán vịt quay Cô Ba" maxLength={160} autoComplete="organization" disabled={busy} /></span></label>
          <AuthPassword label="Đặt mật khẩu" value={password} onChange={setPassword} autoComplete="new-password" disabled={busy} />
          <label className="ha-consent"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
            <span>Tôi đồng ý với <a href="/terms.html" target="_blank" rel="noreferrer">Điều khoản</a> và <a href="/privacy.html" target="_blank" rel="noreferrer">Chính sách xử lý dữ liệu cá nhân</a> của HD.</span></label>
        </>}
        {screen === 'reset' && <>
          <AuthPassword label="Mật khẩu mới" value={password} onChange={setPassword} autoComplete="new-password" disabled={busy} />
          <AuthPassword label="Nhập lại" value={confirmation} onChange={setConfirmation} autoComplete="new-password" disabled={busy} />
          <div className="ha-checks">{[[password.length >= 8, '8+ ký tự'], [/\d/.test(password), 'Có chữ số'], [password && password === confirmation, 'Trùng khớp']].map(([valid, label]) =>
            <span key={label} data-valid={Boolean(valid)}>{valid && <Check size={13} />}{label}</span>)}</div>
        </>}
        {screen === 'locked' && <><p>Đã nhập sai mật khẩu nhiều lần</p><strong className="ha-countdown">{formatTime(lock)}</strong></>}
        {error && !sheet && <p className="ha-error" role="alert">{error}</p>}
        <div ref={sms.captcha} className="ha-captcha" />
      </div>
      <footer className="ha-footer">
        {action && <button className="ha-primary" type="submit" disabled={busy}>
          {busy ? <><span className="ha-spinner" />{screen === 'password' ? 'Đang đăng nhập…' : 'Đang xử lý…'}</> : <>{action}<span className="ha-primary-arrow"><ArrowRight size={16} /></span></>}
        </button>}
        {screen === 'locked' && <button type="button" className="ha-primary" onClick={lock ? startRecovery : () => clear('password')}>{lock ? 'Đặt lại mật khẩu' : 'Thử lại'}</button>}
        {screen === 'reset-done' && <button type="button" className="ha-primary" onClick={() => clear('password')}>Vào app</button>}
        {screen === 'deleted' && <button type="button" className="ha-primary" onClick={() => {
          try { sessionStorage.removeItem('hd-account-deleted'); } catch { /* Continue to login. */ }
          clear('login');
        }}>Về đăng nhập</button>}
        {screen === 'familiar' && <button type="button" className="ha-primary" disabled={busy} onClick={biometric}><Fingerprint size={19} />Đăng nhập bằng sinh trắc học</button>}
        {screen === 'familiar' && <button type="button" className="ha-text" disabled={busy} onClick={startFamiliarPassword}>Dùng mật khẩu</button>}
        {screen === 'login' && quickLogin && <button type="button" className="ha-text" disabled={busy} onClick={biometric}>Đăng nhập bằng sinh trắc học</button>}
        {['login','password'].includes(screen) && <small>Chưa có tài khoản? <button type="button" className="ha-text" onClick={() => clear('register')} disabled={busy}>Đăng ký</button></small>}
        {screen === 'register' && <small>Đã có tài khoản? <button type="button" className="ha-text" onClick={() => clear('login')} disabled={busy}>Đăng nhập</button></small>}
        {screen === 'recover' && <button type="button" className="ha-text" disabled={busy} onClick={() => clear('login')}>Quay lại đăng nhập</button>}
      </footer>
    </form>
    {sheet && <NoticeSheet title={sheet === 'exists' ? 'Số đã có tài khoản' : sheet === 'biometric' ? 'Chưa nhận ra bạn' : 'Hỗ trợ đăng nhập'}
      onClose={() => { setSheet(''); setError(''); }}>
      {sheet === 'exists' && <><p>{localPhone(phone)}</p><button className="ha-primary" type="button" onClick={() => clear('login')}>Đăng nhập</button>
        <button className="ha-text" type="button" onClick={startRecovery}>Quên mật khẩu</button></>}
      {sheet === 'biometric' && <><p>{error}</p><button className="ha-primary" type="button" onClick={() => { setSheet(''); biometric(); }}>Thử lại</button>
        <button className="ha-text" type="button" onClick={startFamiliarPassword}>Dùng mật khẩu</button></>}
      {sheet === 'support' && <><p>Nếu còn đăng nhập, bạn có thể xác minh số điện thoại trong mục Bảo mật để dùng khi cần đặt lại mật khẩu.</p>
        <button className="ha-primary" type="button" onClick={() => { setSheet(''); setError(''); }}>Đóng</button></>}
    </NoticeSheet>}
  </main>;
}
