import { useRef, useState } from 'react';

export default function CustomerPointsDeduction({ customerId, points, onDeduct, formatNumber }) {
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const request = useRef(null);

  const reset = () => {
    setOpen(false);
    setQuantity('');
    setReason('');
    setStatus(null);
    request.current = null;
  };

  const submit = async event => {
    event.preventDefault();
    if (submitting.current) return;
    const amount = Number(quantity);
    const note = reason.trim();
    if (!/^\d+$/.test(quantity) || !Number.isSafeInteger(amount) || amount < 1 || amount > points) {
      setStatus({ error: true, text: `Nhập số điểm nguyên từ 1 đến ${formatNumber(points)}.` });
      return;
    }
    if (!note) {
      setStatus({ error: true, text: 'Nhập lý do trừ điểm.' });
      return;
    }
    if (request.current?.amount !== amount || request.current?.note !== note) {
      request.current = { id: crypto.randomUUID(), amount, note };
    }
    submitting.current = true;
    setSaving(true);
    setStatus(null);
    try {
      await onDeduct({ customerId, ...request.current });
      reset();
      setStatus({ error: false, text: `Đã trừ ${formatNumber(amount)} điểm.` });
    } catch (error) {
      const text = error?.code === 'permission-denied'
        ? 'Máy chủ chưa cho phép trừ điểm. Vui lòng kiểm tra quyền truy cập.'
        : error?.code
          ? 'Máy chủ chưa xác nhận trừ điểm. Vui lòng kiểm tra kết nối rồi thử lại.'
          : error?.message || 'Chưa thể trừ điểm.';
      setStatus({ error: true, text });
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <div data-customer-points-deduction className="mt-2">
      {open ? (
        <form onSubmit={submit} className="grid gap-2 rounded-xl border border-amber-100 bg-amber-50/30 p-2.5">
          <label className="grid gap-1 font-semibold text-slate-700">
            Số điểm cần trừ
            <input type="text" inputMode="numeric" value={quantity} disabled={saving} onChange={event => setQuantity(event.target.value)}
              className="min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2" />
          </label>
          <label className="grid gap-1 font-semibold text-slate-700">
            Lý do
            <input value={reason} maxLength={200} disabled={saving} onChange={event => setReason(event.target.value)}
              className="min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-2" />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={saving} onClick={reset} className="min-h-11 rounded-lg border border-slate-200 bg-white px-3 font-semibold">Hủy</button>
            <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-emerald-800 px-3 font-semibold text-white disabled:opacity-60">
              {saving ? 'Đang lưu…' : 'Xác nhận trừ điểm'}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" disabled={points < 1} onClick={() => { setStatus(null); setOpen(true); }}
          className="min-h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-3 font-semibold text-emerald-800 disabled:opacity-50">
          Trừ tích điểm
        </button>
      )}
      {status && (
        <p role={status.error ? 'alert' : 'status'} className={`mt-2 ${status.error ? 'text-rose-700' : 'text-emerald-800'}`}>{status.text}</p>
      )}
    </div>
  );
}
