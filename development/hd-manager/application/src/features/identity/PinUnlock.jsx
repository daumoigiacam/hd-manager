import { useRef, useState } from 'react';
import { LockKeyhole, ScanFace } from 'lucide-react';
import { AuthAction, AuthNotice } from './HdLoginReference.jsx';
import { PinKeypad } from './PinKeypad.jsx';

export default function PinUnlock({ checking = false, onBiometric, onVerify, onLogout }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const guard = useRef(false);
  const verifyPin = async value => {
    if (value.length !== 6 || guard.current) return;
    guard.current = true;
    setBusy(true); setError('');
    try { await onVerify(value); }
    catch (problem) { setError(problem?.message || 'Chưa xác minh được mã PIN.'); setPin(''); }
    finally { guard.current = false; setBusy(false); }
  };
  const useBiometric = () => { setPin(''); setShowPin(false); setError(''); onBiometric(); };
  return <main className="ha-shell" data-auth-screen={showPin ? 'pin-unlock' : 'biometric-unlock'}>
    <form className="ha-frame" data-biometric-pending={checking} onSubmit={event => { event.preventDefault(); void verifyPin(pin); }}>
      {showPin ? <>
        <section className="hs-pin-hero">
          <span className="ha-hero-icon"><LockKeyhole size={30} /></span>
          <h1 className="hs-title">Nhập mã PIN</h1>
        </section>
        <PinKeypad value={pin} onChange={value => { setPin(value); setError(''); void verifyPin(value); }} disabled={busy} onBiometric={useBiometric}>
          <button type="button" className="ha-text" disabled={busy} onClick={onLogout}>Quên mã PIN?</button>
          {busy && <p role="status" className="hs-caption">Đang kiểm tra…</p>}
          {error && <p role="alert" className="ha-error">{error}</p>}
        </PinKeypad>
      </> : <>
        <section className="ha-body ha-hero">
          <span className="ha-hero-icon"><ScanFace size={41} /></span>
          <h1>Chào mừng trở lại</h1>
          {checking && <p role="status">Đang xác thực sinh trắc học…</p>}
        </section>
        {!checking && <button type="button" className="ha-text ha-right" onClick={() => setShowPin(true)}>Dùng mã PIN</button>}
      </>}
    </form>
    {!checking && !showPin && <AuthNotice kind="biometric" title="Chưa nhận ra bạn" icon={<ScanFace size={30} />}
      onClose={() => setShowPin(true)}>
      <p>Giữ máy ngang tầm mặt rồi thử lại</p>
      <AuthAction arrow={false} onClick={useBiometric}>Thử lại</AuthAction>
      <button type="button" className="ha-secondary" onClick={() => setShowPin(true)}>Dùng mã PIN</button>
      <button type="button" className="ha-text" onClick={onLogout}>Dùng mật khẩu</button>
    </AuthNotice>}
  </main>;
}
