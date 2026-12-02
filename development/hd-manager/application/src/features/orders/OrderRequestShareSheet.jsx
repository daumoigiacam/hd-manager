import { useEffect, useMemo, useState } from 'react';
import { Share2 } from 'lucide-react';
import TemplateSheet from '../../design-system/TemplateSheet.jsx';

export default function OrderRequestShareSheet({
  date, onDateChange, employees, initialEmployeeId, canShareCompany, isReady, isPreparing, status, onClose, onPrepareShare, onShare,
}) {
  const [employeeIds, setEmployeeIds] = useState(() => (
    initialEmployeeId === undefined ? [] : [initialEmployeeId]
  ));
  const [includeDispatched, setIncludeDispatched] = useState(false);
  const isCompany = canShareCompany && employeeIds === null;
  const selectedEmployees = useMemo(() => isCompany
    ? employees
    : employees.filter(employee => employeeIds?.includes(employee.id)), [employees, employeeIds, isCompany]);
  const lineCount = selectedEmployees.reduce(
    (total, employee) => total + (includeDispatched ? employee.total : employee.remaining), 0,
  );

  const selection = useMemo(() => isReady && lineCount > 0 ? {
    employeeIds: isCompany ? null : selectedEmployees.map(employee => employee.id),
    includeDispatched,
    scopeLabel: isCompany ? 'Toàn công ty'
      : selectedEmployees.length === 1 ? selectedEmployees[0].name : selectedEmployees.length + ' nhân viên',
  } : null, [isReady, lineCount, isCompany, selectedEmployees, includeDispatched]);
  const [preparedSelection, setPreparedSelection] = useState(null);
  const preparingFiles = Boolean(onPrepareShare && selection && preparedSelection !== selection);

  useEffect(() => {
    if (!onPrepareShare || !selection) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try { await onPrepareShare(selection); } catch { /* Retry on the next explicit share. */ }
      if (active) setPreparedSelection(selection);
    }, 150);
    return () => { active = false; window.clearTimeout(timer); };
  }, [selection, onPrepareShare]);

  function toggleEmployee(employeeId) {
    const current = selectedEmployees.map(employee => employee.id);
    setEmployeeIds(current.includes(employeeId)
      ? current.filter(id => id !== employeeId)
      : [...current, employeeId]);
  }

  return (
    <TemplateSheet title="Chia sẻ" onClose={onClose} closeDisabled={isPreparing}
      titleAction={<input type="date" lang="vi" aria-label="Ngày chia sẻ" className="hd-request-share-date" value={date}
        disabled={isPreparing} onChange={event => { if (event.target.value) onDateChange(event.target.value); }} />}>
      <form className="hd-request-share-scope"
        onSubmit={event => {
          event.preventDefault();
          if (selection && !isPreparing && !preparingFiles) onShare(selection);
        }}>
        <fieldset disabled={isPreparing}>
          <legend>Phạm vi chia sẻ</legend>
          {canShareCompany && (
            <label className="hd-request-share-option hd-request-share-company">
              <input type="checkbox" checked={isCompany} disabled={employees.length === 0} onChange={() => setEmployeeIds(isCompany ? [] : null)} />
              <span>Tất cả nhân viên</span>
            </label>
          )}
          {employees.length > 0 && (
            <div className="hd-request-share-employee-list">
              {employees.map(employee => (
                <label className="hd-request-share-option" key={employee.id}>
                  <input type="checkbox" checked={isCompany || Boolean(employeeIds?.includes(employee.id))}
                    onChange={() => toggleEmployee(employee.id)} />
                  <span>{employee.name}</span>
                  <small aria-hidden="true">{includeDispatched ? employee.total : employee.remaining}</small>
                </label>
              ))}
            </div>
          )}
          <label className="hd-request-share-option hd-request-share-dispatch">
            <input type="checkbox" checked={includeDispatched} onChange={event => setIncludeDispatched(event.target.checked)} />
            <span>Bao gồm hàng đã xuất kho</span>
          </label>
        </fieldset>
        <p className="hd-request-share-count" role="status">
          {!isReady ? 'Đang tải đơn đặt để chia sẻ…'
            : employees.length === 0 ? 'Không có đơn đặt trong phạm vi được phép ở ngày này.'
            : selectedEmployees.length === 0 ? 'Chọn nhân viên để tạo ảnh chia sẻ.'
            : lineCount > 0 ? lineCount + ' dòng hàng sẽ được chia sẻ'
            : 'Phạm vi đã chọn chưa có dòng hàng có thể chia sẻ.'}
        </p>
        {status && <p className="hd-request-share-error" role="alert">{status}</p>}
        <button type="submit" disabled={!selection || isPreparing || preparingFiles} className="hd-sheet-done">
          <Share2 size={17} aria-hidden="true" />
          {isPreparing || preparingFiles ? 'Đang chuẩn bị ảnh…' : 'Chia sẻ'}
        </button>
      </form>
    </TemplateSheet>
  );
}
