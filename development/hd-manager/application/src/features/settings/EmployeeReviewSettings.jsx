import {useEffect, useRef, useState} from 'react';
import { EyeOff, Banknote, Lock, UserRoundCog, CircleCheck } from 'lucide-react';
import {isEmployeeReviewEnabled} from '../../utils/companyEmployeeReviews.js';

export default function EmployeeReviewSettings({company, canManage = false, onSave}) {
  const companyId = company?.id || company?.companyId || '';
  const confirmed = isEmployeeReviewEnabled(company);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const inFlight = useRef(false);
  const lifetime = useRef(0);
  useEffect(() => {
    lifetime.current += 1; inFlight.current = false;
    setDraft(null); setBusy(false); setStatus('');
    return () => { lifetime.current += 1; };
  }, [companyId]);
  const enabled = draft?.companyId === companyId ? draft.enabled : confirmed;
  const changed = enabled !== confirmed;
  const save = async event => {
    event.preventDefault();
    if (!canManage || !companyId || !changed || inFlight.current) return;
    const session = lifetime.current;
    inFlight.current = true; setBusy(true); setStatus('');
    try {
      const result = await onSave?.({employeeReviewsEnabled:enabled});
      if (session !== lifetime.current) return;
      if (!result?.success || result?.queued || result?.pending) {
        setStatus(result?.message || 'Chưa có xác nhận từ máy chủ. Vui lòng kết nối mạng rồi lưu lại.');
        return;
      }
      setDraft(null);
      setStatus(enabled ? 'Đã bật Đánh giá cho công ty.' : 'Đã tắt Đánh giá cho công ty. Kỳ lương chưa chốt không cộng lương đánh giá; lịch sử và kỳ đã chốt được giữ nguyên.');
    } catch {
      if (session === lifetime.current) setStatus('Chưa nhận được xác nhận lưu. Vui lòng kiểm tra kết nối và quyền bật/tắt Đánh giá nhân sự.');
    } finally {
      if (session === lifetime.current) { inFlight.current = false; setBusy(false); }
    }
  };
  return <section aria-label="Đánh giá nhân sự">
    <form onSubmit={save}>
      <div className="st-card st-row">
        <span className="st-icon"><UserRoundCog size={19} /></span>
        <span className="st-copy"><strong id="employee-review-enabled-label">Sử dụng Đánh giá</strong><small>{enabled ? 'Đang bật' : 'Đang tắt'}</small></span>
        <button type="button" className="st-toggle" role="switch" aria-labelledby="employee-review-enabled-label" aria-checked={enabled}
          disabled={!canManage || busy || !companyId} data-on={enabled} onClick={() => {setDraft({companyId,enabled:!enabled});setStatus('');}} />
      </div>
      <h2 className="st-label">Khi tắt</h2>
      <ul className="st-card st-box grid gap-3 text-sm">
        <li className="flex items-start gap-3"><EyeOff size={17} className="shrink-0" />Ẩn chức năng, không nhận đánh giá mới</li>
        <li className="flex items-start gap-3"><Banknote size={17} className="shrink-0" />Kỳ lương chưa chốt không cộng lương đánh giá</li>
        <li className="flex items-start gap-3"><Lock size={17} className="shrink-0" />Lịch sử và bảng lương đã chốt được giữ nguyên</li>
      </ul>
      <p className="st-callout" data-tone="green"><CircleCheck size={15} />{status || (changed
        ? 'Thay đổi chưa lưu.' : confirmed ? 'Đã lưu: công ty đang sử dụng Đánh giá.' : 'Đã lưu: công ty đang tắt Đánh giá.')}</p>
      {!canManage && <p className="st-note">Bạn cần quyền bật/tắt Đánh giá nhân sự.</p>}
      {changed && <div className="st-actions"><button type="submit" disabled={!canManage || busy || !companyId} aria-busy={busy}
        className="st-action">{busy ? 'Đang lưu…' : 'Lưu cài đặt Đánh giá'}</button></div>}
    </form>
  </section>;
}
