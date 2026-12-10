import { useRef, useState } from 'react';
import { Fingerprint } from 'lucide-react';
import { PinKeypad } from './PinKeypad.jsx';
import './hd-auth-reference.css';

export default function PinUnlock({ checking, onBiometric, onVerify, onLogout }) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const guard = useRef(false);
  return <main className="ha-shell">
    <form className="ha-frame" onSubmit={async event => {
      event.preventDefault();
      if (pin.length !== 6 || guard.current) return;
      guard.current = true;
      setBusy(true); setError('');
      try { await onVerify(pin); }
      catch (problem) { setError(problem?.message || 'Chưa xác minh được mã PIN.'); setPin(''); }
      finally { guard.current = false; setBusy(false); }
    }}>
      <section className="ha-body ha-hero">
        <img className="ha-hero-logo" src="/brand/hd-manager-logo-compact.png" alt="HD Manager" />
        <h1>{showPin ? 'Nhập mã PIN' : 'Mở HD Manager'}</h1>
        {checking ? <p role="status">Đang xác thực sinh trắc học…</p> :
          showPin ? <div className="hs-unlock"><PinKeypad value={pin} onChange={setPin} disabled={busy} /></div> :
          <p>Chưa mở khóa bằng sinh trắc học.</p>}
        {error && <p className="ha-error" role="alert">{error}</p>}
      </section>
      {!checking && <footer className="ha-footer">
        {showPin ? <button type="submit" className="ha-primary" disabled={busy || pin.length !== 6}>{busy ? 'Đang kiểm tra…' : 'Mở khóa'}</button> :
          <button type="button" className="ha-primary" onClick={onBiometric}><Fingerprint size={20} />Thử lại</button>}
        {!showPin && <button type="button" className="ha-text" onClick={() => setShowPin(true)}>Dùng mã PIN</button>}
        <button type="button" className="ha-text" disabled={busy} onClick={onLogout}>{showPin ? 'Quên mã PIN?' : 'Dùng mật khẩu'}</button>
      </footer>}
    </form>
  </main>;
}
