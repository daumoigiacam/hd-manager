import { useEffect, useRef, useState } from 'react';
import { Plus, ChevronRight, CreditCard } from 'lucide-react';
import { getCompanyBankAccounts, buildCompanyBankAccountUpdate } from './companyBankAccounts.js';

export default function CompanyBankAccounts({ company, banks, canEdit, canManageAccounts = canEdit, canManageQr = canEdit, onSave, draft, setDraft, scope = company?.id }) {
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [useForInvoices, setUseForInvoices] = useState(false);
  const context = useRef({active: true, scope});
  context.current.scope = scope;
  const lock = useRef(false), baseCompany = useRef(company);
  useEffect(() => { context.current.active = true; return () => { context.current.active = false; }; }, [scope]);
  const isCurrent = value => context.current.active && context.current.scope === value;
  const accounts = getCompanyBankAccounts(draft ? baseCompany.current : company);
  const primaryId = (draft ? baseCompany.current : company).primaryCompanyBankAccountId || accounts[0]?.id;
  const canSaveDraft = canEdit && (canManageAccounts || canManageQr && draft?.id === primaryId);
  const open = (account, makePrimary = false) => {
    if (lock.current) return;
    baseCompany.current = company;
    setStatus('');
    setUseForInvoices(makePrimary || !accounts.length || account?.id === primaryId);
    setDraft({
      id: crypto.randomUUID(), bankId: '', bankName: '', bankAccountName: '', bankAccountNumber: '',
      invoiceQrTemplate: 'qr_only', autoReconcileByOrderCode: true,
      sepayUseVirtualAccount: false, sepayVirtualAccountNumber: '',
      ...account,
      ...(account?.id === primaryId && company.invoiceQrTemplate ? {invoiceQrTemplate: company.invoiceQrTemplate} : {}),
    });
  };
  const field = (key, label, props = {}) => <label className="block text-sm text-gray-700">
    <span className="mb-1 block font-semibold">{label}</span>
    <input {...props} disabled={!canManageAccounts} value={draft[key] ?? ''} onChange={event => setDraft(value => ({ ...value, [key]: event.target.value }))} className="w-full min-w-0 border-0 border-b border-gray-300 bg-white px-1 py-3 outline-none focus:border-emerald-600" />
  </label>;
  if (!draft) return <div data-bank-accounts="list" className="bg-white">
    {accounts.length > 0 ? <p className="px-1 py-3 text-sm text-slate-600">Tài khoản có nhãn “Dùng cho hóa đơn” được dùng để nhận tiền từ hóa đơn.</p> : <p className="px-1 py-3 text-sm text-slate-600">Chưa có tài khoản nhận tiền.</p>}
    <div className="hd-bank-account-list divide-y divide-gray-300">{accounts.map(account => (
      <div key={account.id} data-bank-account-card data-primary-account={account.id === primaryId || undefined}
        className="flex flex-wrap items-start gap-x-2 py-2">
        <button type="button" onClick={() => open(account)} className="hd-bank-account-open flex min-w-0 flex-1 items-start gap-2 py-2 text-left">
          <CreditCard size={22} className="hd-bank-account-icon shrink-0 text-gray-500" aria-hidden="true" />
          <span className="hd-bank-account-copy min-w-0 flex-1 break-words">
            <span className="hd-bank-account-name block text-sm font-semibold">{account.bankName}</span>
            <span className="hd-bank-account-number block text-xs text-gray-600">{account.bankAccountNumber}</span>
            <span className="hd-bank-account-owner block text-xs text-gray-500">{account.bankAccountName}</span>
          </span>
          <ChevronRight size={18} className="shrink-0" aria-hidden="true" />
        </button>
        {account.id === primaryId ? (
          <span className="hd-bank-account-primary pt-2 text-xs font-semibold text-emerald-700">Dùng cho hóa đơn</span>
        ) : canEdit && canManageAccounts && (
          <button type="button" onClick={() => open(account, true)}
            aria-label={`Đặt làm mặc định ${account.bankName}`}
            className="hd-bank-account-default min-h-11 rounded-lg px-2 text-xs font-semibold text-emerald-700">
            Đặt làm mặc định
          </button>
        )}
      </div>
    ))}</div>
    {canManageAccounts && (
      <div className="hd-bank-account-actions hd-template-sticky-actions">
        <button type="button" aria-label="Thêm tài khoản ngân hàng" onClick={() => open(null)} className="hd-sheet-done inline-flex items-center justify-center gap-2"><Plus size={18} /> Thêm tài khoản</button>
      </div>
    )}
  </div>;
  return <form data-bank-accounts="detail" className="space-y-5 bg-white" onSubmit={async event => {
    event.preventDefault();
    if (lock.current || !canSaveDraft) return;
    const submittedScope = scope;
    lock.current = true;
    setSaving(true); setStatus('');
    try {
      const patch = buildCompanyBankAccountUpdate(baseCompany.current, draft, useForInvoices, {canManageAccounts, canManageQr});
      const result = await onSave(patch, {baseCompany: baseCompany.current});
      if (!result?.success || !result.confirmed || result.queued || result.pending) throw new Error(result?.message || 'Máy chủ chưa xác nhận tài khoản. Vui lòng lưu lại.');
      if (isCurrent(submittedScope)) { baseCompany.current = {...baseCompany.current, ...patch}; setStatus('Đã lưu tài khoản ngân hàng.'); }
    } catch (error) { if (isCurrent(submittedScope)) setStatus(error.message); }
    finally { lock.current = false; if (isCurrent(submittedScope)) setSaving(false); }
  }}>
    <fieldset disabled={saving || !canEdit} className="min-w-0 space-y-5">
      {field('bankAccountName', 'Chủ tài khoản', { required: true })}
      {field('bankAccountNumber', 'Số tài khoản', { required: true, inputMode: 'numeric' })}
      <label className="block text-sm font-semibold">Tên ngân hàng
        <select required disabled={!canManageAccounts} value={draft.bankId} onChange={event => { const bank = banks.find(item => item.value === event.target.value); if (bank) setDraft(value => ({ ...value, bankId: bank.value, bankName: bank.label })); }} className="mt-1 w-full border-0 border-b border-gray-300 bg-white py-3 text-sm font-normal">
          <option value="" disabled>Chọn ngân hàng</option>
          {draft.bankId && !banks.some(bank => bank.value === draft.bankId) && <option value={draft.bankId}>{draft.bankName}</option>}
          {banks.map(bank => <option key={bank.value} value={bank.value}>{bank.label}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold">Mẫu QR<select disabled={!canManageQr || !canSaveDraft} value={draft.invoiceQrTemplate} onChange={event => setDraft(value => ({ ...value, invoiceQrTemplate: event.target.value }))} className="mt-1 w-full border-0 border-b border-gray-300 bg-white py-3 text-sm font-normal"><option value="qr_only">Chỉ mã QR</option><option value="compact2">Compact 2</option><option value="compact">Compact</option><option value="print">Print</option></select></label>
      <label className="block text-sm font-semibold">Nội dung mẫu<input readOnly value="TT HD000001" className="mt-1 w-full border-0 border-b border-gray-300 bg-white py-3 font-normal" /></label>
      <label className="flex items-center justify-between gap-3 text-sm">Tự động đối soát<input disabled={!canManageAccounts} type="checkbox" checked={draft.autoReconcileByOrderCode} onChange={event => setDraft(value => ({ ...value, autoReconcileByOrderCode: event.target.checked }))} /></label>
      <label className="flex items-center justify-between gap-3 text-sm">Sử dụng tài khoản VA<input disabled={!canManageAccounts} type="checkbox" checked={draft.sepayUseVirtualAccount} onChange={event => setDraft(value => ({ ...value, sepayUseVirtualAccount: event.target.checked }))} /></label>
      {draft.sepayUseVirtualAccount && field('sepayVirtualAccountNumber', 'Số tài khoản VA', { required: true })}
      <label className="flex items-center justify-between gap-3 text-sm">Dùng cho hóa đơn<input type="checkbox" disabled={!canManageAccounts || draft.id === primaryId || !accounts.length} checked={draft.id === primaryId || !accounts.length || useForInvoices} onChange={event => setUseForInvoices(event.target.checked)} /></label>
      {canSaveDraft && <button type="submit" className="w-full rounded-lg bg-emerald-600 py-3 text-sm font-bold text-white disabled:opacity-50">{saving ? 'Đang lưu...' : 'Lưu tài khoản'}</button>}
    </fieldset>
    {status && <p role="status" className="text-sm text-gray-700">{status}</p>}
  </form>;
}
