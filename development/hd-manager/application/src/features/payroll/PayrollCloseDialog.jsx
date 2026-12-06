import { useEffect, useState } from 'react';
import { AlertTriangle, Check, ChevronLeft, LockKeyhole } from 'lucide-react';
import { getPayrollMonthRange, summarizePayrollWorkspace } from './payrollWorkspaceModel.js';
import { useModalScrollLock } from '../../layout/useModalScrollLock.js';
import PayrollPolicyCompletion from './PayrollPolicyCompletion.jsx';
import './payroll-reference.css';

const money = value => Math.round(Number(value) || 0).toLocaleString('vi-VN') + ' đ';

export default function PayrollCloseDialog({ monthKey, closeDateLabel, rows, eligible, busy, status, onCancel, onConfirm,
  blockers = [], missingPolicies = [], employees = [], onCompletePolicy, previousPeriodReady = false, attendanceReady = false, dateReady = false }) {
  useModalScrollLock(true);
  const [confirmed, setConfirmed] = useState(false);
  const [reviewing, setReviewing] = useState(null);
  useEffect(() => setConfirmed(false), [rows, eligible, blockers]);
  const summary = summarizePayrollWorkspace(rows);
  const range = getPayrollMonthRange(monthKey);
  const month = monthKey.slice(5);
  const deductionsRecorded = rows.length > 0 && rows.every(row =>
    row.details?.insuranceDeduction != null && row.details?.personalIncomeTax != null);
  const checks = [
    ['Kỳ trước', previousPeriodReady, previousPeriodReady ? 'Không có cảnh báo chốt kỳ liền trước' : 'Cần đối chiếu kỳ lương liền trước'],
    ['Chấm công', attendanceReady, attendanceReady ? 'Đã tải dữ liệu từ Chấm công' : 'Chưa có xác nhận dữ liệu Chấm công'],
    ['Bảo hiểm và thuế', deductionsRecorded, deductionsRecorded ? 'Có số khấu trừ trong bảng lương' : 'Chưa có số khấu trừ BH và thuế đã ghi nhận cho cả kỳ'],
    ['Chính sách lương', missingPolicies.length === 0, missingPolicies.length ? missingPolicies.length + ' nhân viên cần rà soát chính sách' : 'Có chính sách lương cho tất cả nhân viên'],
    ['Nợ chuyển kỳ', summary.carryCount === 0 || confirmed, summary.carryCount ? summary.carryCount + ' nhân viên cần đối chiếu số dư' : 'Không có nợ chuyển kỳ'],
  ];
  const ready = checks.filter(([, done]) => done).length;

  return <div className="hd-modal-layer fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4" data-hd-modal-root="true" role="presentation">
    <section role="dialog" aria-modal="true" aria-labelledby="payroll-close-title" className="pr-close-dialog hd-modal-surface flex h-full w-full max-w-md flex-col overflow-hidden sm:max-h-[92vh] sm:rounded-2xl">
      <header className="hd-payroll-reference-header flex min-h-16 items-center gap-3 px-4 py-3">
        <button type="button" onClick={onCancel} disabled={busy} aria-label="Quay lại bảng lương" className="pr-header-back shrink-0"><ChevronLeft size={20} /></button>
        <div><h2 id="payroll-close-title" className="font-bold">Chốt lương tháng {month}</h2><p className="text-xs">Kiểm tra 5 mục trước khi khóa kỳ</p></div>
      </header>
      <div className="hd-modal-body pr-content min-h-0 flex-1">
        {reviewing ? <PayrollPolicyCompletion key={reviewing.id} employee={reviewing} employees={employees} monthKey={monthKey}
          onSave={async payload => {
            const result = await onCompletePolicy(payload);
            if (result?.success !== false) setConfirmed(false);
            return result;
          }}
          onCancel={() => setReviewing(null)} /> : <>
          <div className="pr-card pr-close-progress"><div><small>Đã sẵn sàng</small><strong className="text-xl">{ready} / 5 mục</strong></div>
            <progress aria-label="Tiến độ kiểm tra chốt lương" value={ready} max={5} /></div>
          <div className="pr-card">
            {checks.map(([label, done, description]) => <div className="pr-check-row" key={label}>
              <span className="pr-check-status" data-pending={!done || undefined}>{done ? <Check size={16} /> : <AlertTriangle size={15} />}</span>
              <div><strong>{label}</strong><small>{description}</small></div>
            </div>)}
          </div>
          {(blockers.length > 0 || missingPolicies.length > 0) && <section className="pr-card pr-close-warnings" aria-label="Cần hoàn thiện trước khi chốt">
            <h3>{missingPolicies.length ? missingPolicies.length + ' nhân viên chưa có chính sách lương của kỳ' : 'Cần hoàn thiện trước khi chốt'}</h3>
            <ul className="my-2 space-y-1 text-xs">{blockers.map(reason => <li key={reason}>{reason}</li>)}</ul>
            {missingPolicies.map(employee => <div key={employee.id} className="pr-policy-row"><span><strong>{employee.name}</strong><small>{employee.position}</small></span>
              {onCompletePolicy ? <button type="button" onClick={() => setReviewing(employee)} disabled={busy} className="pr-button pr-secondary">Rà soát chính sách</button> : <small>Chờ người có quyền rà soát</small>}</div>)}
          </section>}
          {summary.carryCount > 0 && <details className="pr-card pr-close-warnings">
            <summary><strong>{summary.carryCount} nhân viên lương âm</strong><small>Tổng {money(summary.carryForward)} · Chuyển sang kỳ sau khi chốt</small></summary>
            {rows.filter(row => Number(row.details?.endingDebt) > 0).map(row => <div key={row.emp.id} className="pr-policy-row"><span>{row.emp.name}</span><strong>{money(row.details.endingDebt)}</strong></div>)}
          </details>}
          <label className="pr-card flex items-start gap-3"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-800" />
            <span>Tôi xác nhận đã đối chiếu số liệu {range?.label.toLowerCase()} để khóa kỳ.</span></label>
          {status && !status.startsWith('Đang lưu') && <p role="alert" className="pr-card text-red-700">{status}</p>}
        </>}
      </div>
      <footer className="pr-footer hd-modal-actions">
        <div><button type="button" disabled={!confirmed || !eligible || busy || Boolean(reviewing)} onClick={onConfirm} className="pr-button pr-primary">
          <LockKeyhole size={17} />{busy ? 'Đang chốt...' : 'Xác nhận chốt lương'}
        </button></div>
        <small>{dateReady ? 'Ngày chốt được xác minh theo thời gian máy chủ.' : 'Có thể chốt từ ngày ' + closeDateLabel + '.'}</small>
      </footer>
    </section>
  </div>;
}