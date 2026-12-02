import React, { useRef, useState } from 'react';

export default function DebtPaymentDialog({
  heading, detail, payment, onChange, onSubmit, onClose, saving, ready, status,
  collectorName, formatAmount, parseAmount,
}) {
  const repayment = payment.kind === 'repayment';
  return (
    <div className="hd-modal-layer fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" data-hd-modal-root="true">
      <div className="hd-modal-surface w-full max-w-sm rounded-2xl bg-white p-5" role="dialog" aria-modal="true" aria-label="Ghi nhận thanh toán">
        <h3 className="mb-1 text-lg font-bold">{heading}</h3>
        {detail && <p className="mb-4 text-xs font-semibold text-blue-600">{detail}</p>}
        <form onSubmit={onSubmit} className="flex min-h-0 flex-col">
          <div className="hd-modal-body space-y-3">
            <input required type="tel" inputMode="numeric" value={formatAmount(payment.amount)}
              onChange={event => onChange({ ...payment, amount: parseAmount(event.target.value) })}
              className="w-full rounded-xl border p-3 text-lg font-bold text-emerald-600" placeholder="Số tiền (VNĐ)" aria-label="Số tiền (VNĐ)" />
            <select aria-label="Phương thức thu" value={payment.method}
              onChange={event => onChange({ ...payment, method: event.target.value })}
              className="w-full rounded-xl border bg-white p-3 text-sm">
              <option value="Tiền mặt">Tiền mặt</option>
              <option value="Chuyển khoản">Chuyển khoản</option>
            </select>
            <input type="date" aria-label="Ngày ghi nhận" value={payment.date}
              onChange={event => onChange({ ...payment, date: event.target.value })}
              className="w-full rounded-xl border bg-white p-3 text-sm" />
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
              <p className="text-xs font-semibold text-emerald-700">{repayment ? 'Người chi' : 'Người thu'}</p>
              <p className="mt-1 text-sm font-bold text-emerald-900">{collectorName || 'Tài khoản đang đăng nhập'}</p>
            </div>
            {status && <p role="status" className="text-sm text-rose-700">{status}</p>}
          </div>
          <div className="hd-modal-actions mt-4 flex gap-2">
            <button type="button" disabled={saving} onClick={onClose} className="flex-1 rounded-xl bg-gray-100 py-3 font-bold text-gray-700">Hủy</button>
            <button type="submit" disabled={saving || !ready} className="flex-1 rounded-xl bg-emerald-700 py-3 font-bold text-white disabled:opacity-60">
              {!ready ? 'Đang xác minh đối chiếu…' : saving ? 'Đang lưu…' : repayment ? 'Xác nhận chi trả nợ' : 'Xác nhận thu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CustomerDebtReceipt({
  name, balanceLabel, initialDate, ready, collectorName, onClose, onSave,
  onSaved, onSavingChange, formatAmount, parseAmount, parseValue, explainError,
}) {
  const [payment, setPayment] = useState(() => ({
    clientMutationId: `p_${crypto.randomUUID()}`,
    kind: 'receipt', amount: '', date: initialDate, method: 'Chuyển khoản',
  }));
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const submit = async event => {
    event.preventDefault();
    if (!ready || submitting.current) return;
    const amount = parseValue(payment.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setStatus('Vui lòng nhập số tiền lớn hơn 0.');
      return;
    }
    submitting.current = true;
    onSavingChange(true);
    setSaving(true);
    setStatus('');
    try {
      const result = await onSave({ ...payment, amount });
      if (!result) throw new Error('Chưa nhận được xác nhận tiếp nhận khoản thu.');
      onSaved(result);
    } catch (error) {
      setStatus(explainError(error, 'Không thể ghi nhận khoản thu. Vui lòng thử lại.'));
    } finally {
      submitting.current = false;
      onSavingChange(false);
      setSaving(false);
    }
  };
  return <DebtPaymentDialog heading="Thu nợ" detail={`${name} · Còn phải thu ${balanceLabel}`}
    payment={payment} onChange={setPayment} onSubmit={submit} onClose={onClose}
    saving={saving} ready={ready} status={status} collectorName={collectorName}
    formatAmount={formatAmount} parseAmount={parseAmount} />;
}
