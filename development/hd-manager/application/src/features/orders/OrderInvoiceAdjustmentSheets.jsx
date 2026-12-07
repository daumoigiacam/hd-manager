import { useEffect, useId, useRef } from 'react';
import { Plus, Undo2, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import './order-invoice-adjustments.css';

const feeSuggestions = ['Vận chuyển', 'Bốc xếp', 'Đá lạnh'];
const returnReasons = ['Hàng không đạt', 'Thiếu size', 'Khách đổi'];
const feePayers = [
  { id: 'buyer', label: 'Khách', description: 'Cộng vào hóa đơn của khách.' },
  { id: 'shared', label: 'Chia đôi', description: 'Khách và công ty cùng chịu phí.' },
  { id: 'seller', label: 'Công ty', description: 'Ghi vào chi phí doanh nghiệp.' },
];
const returnStatuses = [
  { id: 'pending_pickup', label: 'Chưa lấy về', description: 'Khách còn nợ hàng trả', summary: 'Nợ hàng trả' },
  { id: 'retrieved', label: 'Đã lấy về kho', description: 'Đã nhận lại hàng', summary: 'Đã lấy về kho' },
  { id: 'discounted_sale', label: 'Giảm giá', description: 'Bán luôn, trừ vào hóa đơn', summary: 'Giảm giá hóa đơn' },
];

function InvoiceAdjustmentSheet({ title, customerLine, icon: Icon, kind, busy, error, onClose, onSave, submitLabel, children, extraAction }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const requestClose = () => {
    if (!busy) onClose();
  };
  return createPortal(
    <dialog ref={dialog} className="hd-invoice-sheet" data-kind={kind} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); requestClose(); }}
      onClick={event => { if (event.target === event.currentTarget) requestClose(); }}>
      <form onSubmit={event => { event.preventDefault(); if (!busy) onSave(); }}>
        <header className="hd-invoice-sheet__header">
          <span className="hd-invoice-sheet__icon"><Icon size={21} aria-hidden="true" /></span>
          <div className="hd-invoice-sheet__heading">
            <h2 id={titleId}>{title}</h2>
            <p>{customerLine}</p>
          </div>
          <button type="button" className="hd-invoice-sheet__close" aria-label="Đóng" disabled={busy} onClick={requestClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <fieldset className="hd-invoice-sheet__fields" aria-label={title} disabled={busy}>
          {children}
        </fieldset>
        {error && <p role="alert" className="hd-invoice-sheet__error">{error}</p>}
        <footer className="hd-invoice-sheet__actions">
          <button type="button" disabled={busy} onClick={requestClose}>Hủy</button>
          <button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : submitLabel}</button>
          {extraAction}
        </footer>
      </form>
    </dialog>,
    document.body
  );
}

export function OrderFeeSheet({ customerLine, draft, preview, busy, error, onChange, onClose, onSave, onRemove, formatInputCurrency, parseInputCurrency, formatCurrency }) {
  const nameInput = useRef(null);
  const nameId = useId();
  const amountId = useId();
  const payer = feePayers.find(option => option.id === draft.payer) || feePayers[0];
  const money = value => formatCurrency(value) + ' đ';
  return (
    <InvoiceAdjustmentSheet title="Thêm phí" customerLine={customerLine} icon={Plus} kind="fee"
      busy={busy} error={error} onClose={onClose} onSave={onSave} submitLabel="Lưu phí"
      extraAction={onRemove && <button type="button" className="hd-invoice-sheet__remove" disabled={busy} onClick={onRemove}>Xóa phí khỏi đơn</button>}>
      <div>
        <label htmlFor={nameId}>Tên phí</label>
        <input ref={nameInput} id={nameId} value={draft.name} placeholder="Nhập tên phí…"
          onChange={event => onChange({ name: event.target.value })} />
        <div className="hd-invoice-sheet__suggestions" role="group" aria-label="Tên phí gợi ý">
          {feeSuggestions.map(name => <button type="button" key={name} aria-pressed={draft.name === name}
            onClick={() => onChange({ name })}>{name}</button>)}
          <button type="button" aria-pressed={!feeSuggestions.includes(draft.name)}
            onClick={() => { onChange({ name: '' }); nameInput.current.focus(); }}>Khác</button>
        </div>
      </div>
      <div>
        <label htmlFor={amountId}>Số tiền</label>
        <div className="hd-invoice-sheet__amount hd-invoice-sheet__amount--fee">
          <input id={amountId} inputMode="numeric" placeholder="0" value={formatInputCurrency(draft.amount)}
            onChange={event => onChange({ amount: parseInputCurrency(event.target.value) })} />
          <span aria-hidden="true">đ</span>
        </div>
      </div>
      <fieldset>
        <legend>Ai chịu phí?</legend>
        <div className="hd-invoice-sheet__segments">
          {feePayers.map(option => <button type="button" key={option.id} aria-pressed={payer.id === option.id}
            onClick={() => onChange({ payer: option.id })}>{option.label}</button>)}
        </div>
        <p className="hd-invoice-sheet__help">{payer.description}</p>
      </fieldset>
      <dl className="hd-invoice-sheet__fee-preview" aria-live="polite">
        <div><dt>Cộng vào hóa đơn</dt><dd>{money(preview.customerExtraExpense)}</dd></div>
        <div><dt>Chi phí doanh nghiệp</dt><dd>{money(preview.sellerExtraExpense)}</dd></div>
        <div><dt>Tổng hóa đơn mới</dt><dd>{money(preview.amount)}</dd></div>
      </dl>
    </InvoiceAdjustmentSheet>
  );
}

export function OrderReturnSheet({ customerLine, items, draft, busy, error, onChange, onClose, onSave, formatInputCurrency, parseInputCurrency }) {
  const piecesId = useId();
  const weightId = useId();
  const reasonId = useId();
  const discountId = useId();
  const status = returnStatuses.find(option => option.id === draft.status) || returnStatuses[0];
  return (
    <InvoiceAdjustmentSheet title="Trả hàng" customerLine={customerLine} icon={Undo2} kind="return"
      busy={busy} error={error} onClose={onClose} onSave={onSave} submitLabel="Lưu trả hàng">
      {items.length > 0 && <fieldset>
        <legend>Mặt hàng trả</legend>
        <div className="hd-invoice-sheet__products">
          {items.map(item => <button type="button" key={item.index} aria-pressed={draft.itemIndex === item.index}
            onClick={() => onChange({ itemIndex: item.index })}>{item.label}</button>)}
        </div>
      </fieldset>}
      <div className="hd-invoice-sheet__quantity">
        <div>
          <label htmlFor={piecesId}>Số con</label>
          <div className="hd-invoice-sheet__amount">
            <input id={piecesId} inputMode="decimal" placeholder="0" value={draft.pieces}
              onChange={event => onChange({ pieces: event.target.value })} />
            <span aria-hidden="true">con</span>
          </div>
        </div>
        <div>
          <label htmlFor={weightId}>Số kg</label>
          <div className="hd-invoice-sheet__amount">
            <input id={weightId} inputMode="decimal" placeholder="0" value={draft.weightKg}
              onChange={event => onChange({ weightKg: event.target.value })} />
            <span aria-hidden="true">kg</span>
          </div>
        </div>
      </div>
      <div>
        <label htmlFor={reasonId}>Lý do trả</label>
        <input id={reasonId} value={draft.reason} placeholder="Nhập lý do…"
          onChange={event => onChange({ reason: event.target.value })} />
        <div className="hd-invoice-sheet__suggestions" role="group" aria-label="Lý do trả gợi ý">
          {returnReasons.map(reason => <button type="button" key={reason} aria-pressed={draft.reason === reason}
            onClick={() => onChange({ reason })}>{reason}</button>)}
        </div>
      </div>
      <fieldset>
        <legend>Tình trạng hàng</legend>
        <div className="hd-invoice-sheet__statuses">
          {returnStatuses.map(option => <label key={option.id}>
            <input type="radio" name="invoice-return-status" checked={status.id === option.id}
              onChange={() => onChange({ status: option.id })} />
            <span><strong>{option.label}</strong><small>{option.description}</small></span>
          </label>)}
        </div>
      </fieldset>
      {status.id === 'discounted_sale' && <div>
        <label htmlFor={discountId}>Số tiền giảm giá</label>
        <div className="hd-invoice-sheet__amount">
          <input id={discountId} inputMode="numeric" placeholder="0" value={formatInputCurrency(draft.discountAmount)}
            onChange={event => onChange({ discountAmount: parseInputCurrency(event.target.value) })} />
          <span aria-hidden="true">đ</span>
        </div>
      </div>}
      <div className="hd-invoice-sheet__return-summary" aria-live="polite"><span>Sẽ ghi nhận</span><strong>{status.summary}</strong></div>
    </InvoiceAdjustmentSheet>
  );
}
