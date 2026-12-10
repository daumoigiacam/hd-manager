import { Delete, ScanFace } from 'lucide-react';

export function PinKeypad({ value, onChange, disabled, onBiometric, children }) {
  return <div className="hs-pin">
    <label className="hs-pin-dots">
      <span className="sr-only">Mã PIN 6 chữ số</span>
      <input value={value} onChange={event => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
        type="password" inputMode="none" maxLength={6} autoComplete="off" disabled={disabled} />
      {Array.from({ length: 6 }, (_, index) => <span key={index} aria-hidden="true" data-filled={index < value.length} />)}
    </label>
    <div className="hs-pin-note">{children}</div>
    <div className="hs-pin-keys" aria-label="Bàn phím mã PIN">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit => <button key={digit} type="button"
        disabled={disabled || value.length === 6} onClick={() => onChange(value + digit)}>{digit}</button>)}
      {onBiometric && <button className="hs-pin-icon" type="button" aria-label="Dùng sinh trắc học" onClick={onBiometric} disabled={disabled}><ScanFace size={23} /></button>}
      <button type="button" data-zero="true" disabled={disabled || value.length === 6} onClick={() => onChange(value + '0')}>0</button>
      <button className="hs-pin-icon" aria-label="Xóa số cuối" type="button" disabled={disabled || !value.length} onClick={() => onChange(value.slice(0, -1))}><Delete size={23} /></button>
    </div>
  </div>;
}
