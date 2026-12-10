import { useEffect, useRef, useState } from 'react';
import { AuthOtpInput, AuthPassword, useSmsProof } from './HdLoginReference.jsx';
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
  return <SecurityDialog title={title} externalChallenge busy={busy} onClose={onClose}>
    <form className="hs-form" onSubmit={submit}>
      <AuthPassword label="Mật khẩu hiện tại" value={password} onChange={setPassword} disabled={busy} />
      <p>Mã OTP sẽ được gửi qua SMS tới <strong>{info.phone}</strong>.</p>
      <div ref={sms.captcha} />
      {sent && <AuthOtpInput value={code} onChange={setCode} disabled={busy} />}
      <button type="button" className={sent ? 'ha-text' : 'ha-primary'} onClick={send} disabled={busy || cooldown || !password}>
        {cooldown ? 'Đã gửi mã' : sent ? 'Gửi lại mã' : 'Gửi mã OTP'}</button>
      {sent && <button type="submit" className="ha-primary" disabled={busy || code.length !== 6}>Xác nhận</button>}
      {status && <p role="alert" className="ha-error">{status}</p>}
    </form>
  </SecurityDialog>;
}
