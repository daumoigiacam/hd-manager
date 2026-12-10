import { useEffect, useRef, useState } from 'react';
import { UserRoundSearch, UserRoundPlus, Truck, Cake, CalendarDays, Receipt, CircleCheck } from 'lucide-react';
import {settingsInteger} from '../../utils/settingsFormValidation.js';

export const CARE_RULES = [
  ['inactive', 'Khách lâu chưa mua', 'Em chào anh/chị, lâu rồi chưa được phục vụ mình. Khi nào anh/chị cần hàng, cứ nhắn em để em hỗ trợ ạ.'],
  ['first_order', 'Khách mới', 'Em chào anh/chị, cảm ơn anh/chị đã tin tưởng và ủng hộ. Có gì cần hỗ trợ, anh/chị cứ liên hệ em ạ.'],
  ['delivered', 'Sau khi giao hàng', 'Em chào anh/chị, em xin phép hỏi thăm đơn hàng mình nhận đã đầy đủ và thuận tiện chưa ạ?'],
  ['birthday', 'Sinh nhật khách hàng', 'HD CONNECT kính chúc anh/chị sinh nhật vui vẻ, nhiều sức khỏe, hạnh phúc và thành công ạ!'],
  ['holiday', 'Ngày lễ', 'HD CONNECT kính chúc anh/chị và gia đình một ngày lễ vui vẻ, bình an và nhiều sức khỏe ạ!'],
  ['payment', 'Sau khi nhận thanh toán', 'Em cảm ơn anh/chị đã thanh toán. Rất cảm ơn anh/chị đã luôn tin tưởng và đồng hành cùng chúng em ạ.'],
];

export default function CustomerCareSettings({ company, selected, onSelect, onSave, canEdit, scope = company?.id }) {
  const rule = CARE_RULES.find(([id]) => id === selected);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const lock = useRef(false);
  const baseCompany = useRef(company), enabledAt = useRef(null);
  const context = useRef({active: true, scope});
  context.current.scope = scope;
  useEffect(() => { context.current.active = true; return () => { context.current.active = false; }; }, [scope]);
  const isCurrent = value => context.current.active && context.current.scope === value;
  const open = (id, message) => {
    if (lock.current) return;
    baseCompany.current = company;
    enabledAt.current = company?.customerCareRules?.[id]?.enabledAt || new Date().toISOString();
    setDraft({ enabled: false, sender: 'company', inactiveDays: 7, holidayDates: [], message, ...company?.customerCareRules?.[id] });
    setStatus('');
    onSelect(id);
  };
  const save = async event => {
    event.preventDefault();
    if (!canEdit || lock.current) return;
    if (!String(draft.message || '').trim()) { setStatus('Vui lòng nhập nội dung tin nhắn.'); return; }
    if (selected === 'holiday' && !draft.holidayDates.length) { setStatus('Vui lòng chọn ít nhất một ngày lễ.'); return; }
    lock.current = true;
    setBusy(true);
    setStatus('');
    const submittedScope = scope;
    try {
      const inactiveDays = settingsInteger(draft.inactiveDays, {min: 1, max: 3650, label: 'Số ngày chưa mua'});
      const patch = { customerCareRules: {
        ...baseCompany.current?.customerCareRules,
        [selected]: { ...draft, message: draft.message.trim(), inactiveDays, enabledAt: draft.enabled ? enabledAt.current : null },
      } };
      const result = await onSave(patch, {baseCompany: baseCompany.current});
      if (!result?.success || !result.confirmed || result.queued || result.pending) throw new Error(result?.message || 'Máy chủ chưa xác nhận. Vui lòng lưu lại.');
      if (isCurrent(submittedScope)) { baseCompany.current = {...baseCompany.current, ...patch}; setStatus('Đã lưu.'); }
    } catch (error) { if (isCurrent(submittedScope)) setStatus(error?.code === 'firestore/sync-pending' ? 'Máy chủ chưa xác nhận. Cài đặt đang chờ đồng bộ.' : error.message || 'Không thể lưu.'); }
    finally { lock.current = false; if (isCurrent(submittedScope)) setBusy(false); }
  };
  const quickToggle = async (id, message) => {
    if (!canEdit || lock.current) return;
    const rules = company?.customerCareRules || {};
    const existing = rules[id] || {};
    const enabled = existing.enabled !== true;
    if (enabled && id === 'holiday' && !existing.holidayDates?.length) {
      open(id, message);
      setDraft(previous => ({...previous, enabled: true}));
      return;
    }
    lock.current = true;
    setBusy(true);
    setStatus('');
    const submittedScope = scope;
    try {
      const patch = {customerCareRules: {...rules, [id]: {
        sender: 'company', inactiveDays: 7, holidayDates: [], message, ...existing, enabled,
        enabledAt: enabled ? new Date().toISOString() : null,
      }}};
      const result = await onSave(patch, {baseCompany: company});
      if (!result?.success || !result.confirmed || result.queued || result.pending) {
        throw new Error(result?.message || 'Máy chủ chưa xác nhận. Vui lòng thử lại.');
      }
      if (isCurrent(submittedScope)) setStatus('Đã lưu.');
    } catch (error) {
      if (isCurrent(submittedScope)) setStatus(error.message || 'Không thể lưu.');
    } finally {
      lock.current = false;
      if (isCurrent(submittedScope)) setBusy(false);
    }
  };
  if (!rule || !draft) {
    const icons = [UserRoundSearch, UserRoundPlus, Truck, Cake, CalendarDays, Receipt];
    return <div>
      <p className="st-note mb-4">Tự động nhắn tin cho khách</p>
      <div className="st-card">
        {CARE_RULES.map(([id, title, message], index) => {
          const Icon = icons[index];
          const enabled = company?.customerCareRules?.[id]?.enabled === true;
          return <div className="st-row" key={id}>
            <span className="st-icon" aria-hidden="true"><Icon size={19} /></span>
            <button type="button" className="st-copy text-left" data-care-rule={id} onClick={() => open(id, message)}><strong>{title}</strong></button>
            <button type="button" className="st-toggle" role="switch" aria-label={title} aria-checked={enabled} data-on={enabled}
              disabled={!canEdit || busy} onClick={() => quickToggle(id, message)} />
          </div>;
        })}
      </div>
      <p className="st-callout" data-tone="green"><CircleCheck size={15} />Bật/tắt được lưu ngay. Chạm vào tên mục để sửa nội dung tin nhắn.</p>
      {status && <p className="st-callout" role="status">{status}</p>}
    </div>;
  }
  return <form onSubmit={save} className="space-y-5">
    <fieldset disabled={!canEdit || busy} className="space-y-5">
      <label className="flex items-center justify-between gap-4 text-sm">Trạng thái<input type="checkbox" checked={draft.enabled} onChange={e => setDraft({ ...draft, enabled: e.target.checked })} className="h-5 w-5" /></label>
      <label className="block text-sm">Người gửi<select className="mt-2 w-full rounded-lg border p-3" value={draft.sender} onChange={e => setDraft({ ...draft, sender: e.target.value })}><option value="company">Tài khoản công ty</option><option value="assigned_employee">Nhân viên phụ trách khách hàng</option></select></label>
      {selected === 'inactive' && <label className="block text-sm">Số ngày chưa mua<input type="number" min="1" max="3650" required value={draft.inactiveDays} onChange={e => setDraft({ ...draft, inactiveDays: e.target.value })} className="mt-2 w-full rounded-lg border p-3" /></label>}
      {selected === 'holiday' && <div className="space-y-2 text-sm"><label htmlFor="care-holiday">Ngày lễ</label><input id="care-holiday" type="date" className="w-full rounded-lg border p-3" onChange={e => { if (e.target.value) setDraft({ ...draft, holidayDates: [...new Set([...draft.holidayDates, e.target.value])].sort() }); }} />{draft.holidayDates.map(date => <label key={date} className="flex items-center gap-2"><input type="checkbox" checked onChange={() => setDraft({ ...draft, holidayDates: draft.holidayDates.filter(item => item !== date) })} />{date}</label>)}</div>}
      <label className="block text-sm">Nội dung tin nhắn<textarea required maxLength={2000} rows={6} value={draft.message} onChange={e => setDraft({ ...draft, message: e.target.value })} className="mt-2 w-full resize-y rounded-lg border p-3" /></label>
    </fieldset>
    {status && <p role="status" className="text-sm">{status}</p>}
    <button disabled={busy || !canEdit} type="submit" className="st-action">{busy ? 'Đang lưu...' : 'Lưu'}</button>
  </form>;
}
