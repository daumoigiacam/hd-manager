import { useEffect, useRef, useState } from 'react';
import { AuthAction, AuthOtpInput, AuthPassword, formatAuthPhone, useSmsProof } from './HdLoginReference.jsx';
import { phoneOtpErrorMessage } from '../../services/firebasePhoneProof.js';
import SecurityDialog from './SecurityDialog.jsx';

export default function PhoneSecurityEditor({ info, verifyPhone = false, onClose, onSave }) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const guard = useRef(false);
  const timer = useRef(null);
  const sms = useSmsProof();
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = async operation => {
    if (guard.current) return;
    guard.current = true;
    setBusy(true);
    setStatus('');
    try { await operation(); }
    catch (error) { setStatus(error?.code?.startsWith('auth/') || error?.code === 'SMS_PROOF_INVALID' ? phoneOtpErrorMessage(error) : error.message); }
    finally { guard.current = false; setBusy(false); }
  };
  const send = () => run(async () => {
    if (!password || cooldown) return;
    if (!(await sms.send(info.phone))) return;
    setCode('');
    setSent(true);
    setCooldown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCooldown(false), 30000);
  });
  const submit = event => {
    event.preventDefault();
    return run(async () => {
      const proof = await sms.verify(code);
      setSent(false);
      await onSave({ ...(verifyPhone ? { verifyPhone: true } : { enabled: !info.enabled }), smsToken: proof, password });
    });
  };
  const title = verifyPhone ? 'Xác minh số điện thoại' : info.enabled ? 'Tắt xác thực hai lớp' : 'Bật xác thực hai lớp';
  return <SecurityDialog title={title} screen="phone-proof" externalChallenge busy={busy} onClose={onClose}>
    <form className="hs-form" onSubmit={submit}>
      <AuthPassword label="Mật khẩu hiện tại" value={password} onChange={setPassword} disabled={busy} />
      <p className="hs-caption">{sent ? 'Mã đã gửi tới' : 'Gửi mã OTP tới'} <strong>{formatAuthPhone(info.phone)}</strong>.</p>
      <div ref={sms.captcha} className="ha-captcha" />
      {sent && <AuthOtpInput value={code} onChange={value => { setCode(value); setStatus(''); }} disabled={busy} invalid={Boolean(status)} />}
      {status && <p role="alert" className="ha-error">{status}</p>}
      <div className="hs-actions">
        {sent ? <>
          <AuthAction type="submit" disabled={busy || code.length !== 6} busy={busy}>Xác nhận</AuthAction>
          <button type="button" className="ha-text" onClick={send} disabled={busy || cooldown || !password}>{cooldown ? 'Đã gửi mã' : 'Gửi lại mã'}</button>
        </> : <AuthAction onClick={send} disabled={busy || cooldown || !password} busy={busy}>Gửi mã OTP</AuthAction>}
      </div>
    </form>
  </SecurityDialog>;
}
