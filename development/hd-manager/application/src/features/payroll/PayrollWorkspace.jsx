import { useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, ChevronDown, ChevronLeft, ChevronRight, Check, FileText, LockKeyhole, Search } from 'lucide-react';
import { buildPayrollCsv, getPayrollCarryoverRows, getPayrollEmployeeState, getPayrollMonthRange, shiftPayrollMonth, summarizePayrollWorkspace } from './payrollWorkspaceModel.js';
import { getPayrollEarnedIncome, getSelectedPayrollCustomerDebt } from '../../utils/payrollCustomerDebt.js';
import { deliverShareText } from '../../utils/shareDelivery.js';
import './payroll-reference.css';

const money = value => Math.round(Number(value) || 0).toLocaleString('vi-VN') + ' đ';
const count = value => Number(value || 0).toLocaleString('vi-VN');
const stateLabels = { ready: 'Nhận đủ lương', carry: 'Còn nợ, chuyển kỳ sau', review: 'Cần kiểm tra' };
const stateShort = { ready: 'Đủ lương', carry: 'Còn nợ', review: 'Cần xem' };
const stateOrder = ['carry', 'ready', 'review'];
const departmentOf = employee => employee?.department || employee?.position || 'Chưa phân bộ phận';
const normalizeSearch = value => String(value || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim();
const initials = name => String(name || 'NV').trim().split(/\s+/).slice(-2).map(part => part.charAt(0)).join('').toUpperCase();
const rangeLabel = range => range.firstLabel.slice(0, 5) + ' – ' + range.lastLabel.slice(0, 5);
const monthTitle = monthKey => 'Tháng ' + monthKey.slice(5) + '/' + monthKey.slice(0, 4);
const allowanceTotal = d => Number(d.supportSalary || 0) + Number(d.responsibilitySalary || 0) + Number(d.roleSalary || 0) + Number(d.experienceSalary || 0);

function MonthControl({ monthKey, onChange, locked }) {
  const range = getPayrollMonthRange(monthKey);
  if (!range) return null;
  return <div className="pr-month-band"><div className="pr-month" aria-label="Chọn tháng lương">
    <button type="button" aria-label="Tháng trước" onClick={() => onChange(shiftPayrollMonth(monthKey, -1))}><ChevronLeft size={19} /></button>
    <div><strong>{monthTitle(monthKey)}</strong><small>{rangeLabel(range)} · {locked ? 'Đã chốt' : 'Đang tạm tính'}</small></div>
    <button type="button" aria-label="Tháng sau" onClick={() => onChange(shiftPayrollMonth(monthKey, 1))}><ChevronRight size={19} /></button>
  </div></div>;
}

function Card({ title, action, children, className = '' }) {
  return <section className={'pr-card ' + className}>
    {(title || action) && <div className="pr-card-heading">{title && <h3>{title}</h3>}{action}</div>}
    {children}
  </section>;
}

function Tiles({ items }) {
  return <div className="pr-tiles" style={{ '--pr-tile-count': items.length }}>
    {items.map(([label, value, tone]) => <div key={label} data-tone={tone}><small>{label}</small><strong>{value}</strong></div>)}
  </div>;
}

function Lines({ rows }) {
  return <dl className="pr-lines">{rows.map(([label, value, note, tone]) => <div key={label} data-tone={tone}>
    <dt>{label}{note && <small>{note}</small>}</dt><dd>{value}</dd>
  </div>)}</dl>;
}

function Footer({ children, note }) {
  return <footer className="pr-footer"><div>{children}</div>{note && <small>{note}</small>}</footer>;
}

function downloadPayrollFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DebtCustomerSelection({ employee, monthKey, sources, details, ready, onSave }) {
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const ids = sources.map(source => source.customerId).filter(Boolean);
  const savedIds = details.customerDebtSelectedIds;
  const chosen = new Set(draft?.ids || savedIds || ids);
  const selectedIds = ids.filter(id => chosen.has(id));
  const enabled = ready && !saving && ids.length > 0;
  const update = next => {
    setMessage('');
    setDraft({ ids: next, revision: draft?.revision ?? employee.payrollCustomerDebtSelection?.revision ?? 0 });
  };
  const selectedBalance = getSelectedPayrollCustomerDebt(sources, selectedIds);
  const difference = selectedBalance - Number(details.previousCustomerDebtBalance || 0);
  const save = async () => {
    if (!draft || !enabled || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave({ employeeId: employee.id, monthKey, customerIds: selectedIds, expectedRevision: draft.revision });
      setDraft(null);
      setMessage('Đã lưu danh sách khách cấn trừ cho kỳ này.');
    } catch (error) {
      setMessage(error?.message || 'Chưa lưu được danh sách khách cấn trừ.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  return <Card title="Công nợ theo khách hàng" action={ids.length > 0 && <button type="button" className="pr-text-button"
    disabled={!enabled} onClick={() => update(selectedIds.length === ids.length ? [] : ids)}>{selectedIds.length === ids.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}</button>}>
    {sources.map(source => <label key={source.customerId || source.customerName} className="pr-debt-choice">
      {source.customerId && <input type="checkbox" disabled={!enabled} checked={chosen.has(source.customerId)} onChange={event => {
        const next = new Set(selectedIds);
        if (event.target.checked) next.add(source.customerId);
        else next.delete(source.customerId);
        update([...next]);
      }} />}
      <span>{source.customerName || source.customerId}</span><strong>{money(source.balance)}</strong>
    </label>)}
    {!sources.length && <p>Kỳ này chưa có chi tiết công nợ theo khách hàng.</p>}
    {draft && <div className="pr-debt-save">
      <Lines rows={[[`Công nợ đã chọn · ${selectedIds.length} khách`, money(selectedBalance)],
        [difference < 0 ? 'Dự kiến hoàn qua lương' : 'Dự kiến khấu trừ qua lương', money(Math.abs(difference))]]} />
      <p>Áp dụng cho kỳ {monthTitle(monthKey).toLowerCase()}. Bỏ chọn có thể hoàn khoản đã khấu trừ kỳ trước vào lương. Số dư của khách vẫn theo sổ nợ.</p>
      <button type="button" className="pr-button pr-primary" disabled={!enabled} onClick={save}>{saving ? 'Đang lưu…' : 'Lưu khách cấn trừ'}</button>
    </div>}
    {message && <p role="status">{message}</p>}
  </Card>;
}

export default function PayrollWorkspace({
  screen, onScreenChange, rows, monthKey, onMonthChange, isLocked,
  periods, carryovers, employees, companyId, canManage, canViewCompany, canReviewClose,
  closeDateLabel, previousPeriodNotice, policyNotice, onCloseRequest,
  onEmployeeOpen, selectedEmployeeId, onOpenAdvance, onOpenEmployeePolicy, onOpenEmployeeDeductions, onOpenSettlements,
  onSavePayrollCustomerDebtSelection, onAdjustLockedSlip, lockedPeriod, onRestorePeriod,
  filterOpen = false, attendanceReady = false, missingPolicyIds = [], dataReady = false,
}) {
  const [listTab, setListTab] = useState('all');
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('all');
  const [shareStatus, setShareStatus] = useState('');
  const [showAttendance, setShowAttendance] = useState(false);
  const [restoreDraft, setRestoreDraft] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState(null);
  const restoreInFlight = useRef(false);
  const missing = new Set(missingPolicyIds);
  const stateOf = row => missing.has(row.emp?.id) ? 'review' : getPayrollEmployeeState(row);
  const summary = useMemo(() => summarizePayrollWorkspace(rows), [rows]);
  const selectedRow = rows.find(row => row.emp?.id === selectedEmployeeId);
  const selectedEmployee = selectedRow?.emp;
  const d = selectedRow?.details || {};
  const canAdjustLockedPeriod = isLocked && canManage && Boolean(onAdjustLockedSlip);
  const activeRestore = restoreDraft?.monthKey === monthKey && restoreDraft.companyId === companyId ? restoreDraft : null;
  const isRestored = Boolean(lockedPeriod?.lastRestoration?.at
    && lockedPeriod.lastRestoration.at === lockedPeriod?.lastAdjustedAt);
  const showRestore = canManage && isLocked && Boolean(onRestorePeriod && lockedPeriod?.lastAdjustmentId) && !isRestored;
  const carry = Number(d.endingDebt) > 0;
  const month = <MonthControl monthKey={monthKey} onChange={onMonthChange} locked={isLocked} />;
  const history = (periods || []).filter(period => !period.isArchived && period.companyId === companyId
    && ['LOCKED', 'ADJUSTED'].includes(String(period.status).toUpperCase()))
    .sort((a, b) => String(b.monthKey).localeCompare(String(a.monthKey)));
  const statusCounts = { ready: 0, carry: 0, review: 0 };
  for (const row of rows) statusCounts[stateOf(row)]++;
  const carryoverRows = getPayrollCarryoverRows({ carryovers, rows, employees, companyId, monthKey, isLocked });
  const canShareSlip = dataReady && selectedRow && stateOf(selectedRow) !== 'review';
  const label = monthTitle(monthKey);

  const submitRestore = async event => {
    event.preventDefault();
    const reason = activeRestore?.reason.trim();
    if (!reason || restoreInFlight.current || !dataReady || !showRestore) return;
    restoreInFlight.current = true;
    setRestoring(true);
    setRestoreFeedback(null);
    try {
      const { expectedAdjustmentId, requestId } = activeRestore;
      const result = await onRestorePeriod({ monthKey, expectedAdjustmentId, requestId, reason });
      setRestoreDraft(null);
      setRestoreFeedback({ monthKey, companyId, message: result.changedCount
        ? `Đã khôi phục ${result.changedCount} phiếu theo bản chốt gốc.`
        : 'Số liệu kỳ lương đã khớp bản chốt gốc.' });
    } catch (error) {
      setRestoreFeedback({ monthKey, companyId, message: error?.message || 'Chưa xác nhận được kết quả khôi phục. Hãy thử lại.' });
    } finally {
      restoreInFlight.current = false;
      setRestoring(false);
    }
  };

  const debtSources = (d.customerDebtSources || []).filter(source => Number(source.balance) > 0);
  const debtBalance = Number(d.customerDebtBalance ?? d.badDebt ?? 0);
  const printableStatus = isLocked ? 'Đã chốt' : 'Tạm tính';
  const openRoster = state => {
    setListTab(state);
    setQuery('');
    setDepartment('all');
    onScreenChange('list');
  };
  const openEmployee = id => {
    setShowAttendance(false);
    setShareStatus('');
    onEmployeeOpen(id);
  };
  const exportPayroll = () => {
    downloadPayrollFile('bang-luong-' + monthKey + '.csv', buildPayrollCsv(rows, monthKey, isLocked), 'text/csv;charset=utf-8');
  };
  const shareSlip = async () => {
    if (!canShareSlip) return;
    const text = [
      'PHIẾU LƯƠNG ' + monthKey + ' · ' + printableStatus,
      selectedEmployee.name + ' · ' + departmentOf(selectedEmployee),
      'Thu nhập: ' + money(d.grossSalary),
      ...(d.attendanceBonus != null ? ['Thưởng chuyên cần: ' + money(d.attendanceBonus)] : []),
      'Khấu trừ: ' + money(d.deductionTotal),
      ...(d.insuranceDeduction != null ? ['BH người lao động đóng: ' + money(d.insuranceDeduction)] : []),
      ...(d.personalIncomeTax != null ? ['Thuế TNCN: ' + money(d.personalIncomeTax)] : []),
      'Thực nhận: ' + money(d.netSalary),
      ...(carry ? ['Nợ chuyển kỳ sau: ' + money(d.endingDebt)] : []),
    ].join('\n');
    try {
      await deliverShareText({ title: 'Phiếu lương ' + monthKey, text }, {
        platform: 'web',
        navigator: globalThis.navigator,
        present: () => {
          downloadPayrollFile('phieu-luong-' + monthKey + '.txt', text, 'text/plain;charset=utf-8');
          return { status: 'saved' };
        },
      });
    } catch (error) {
      if (error?.name !== 'AbortError') setShareStatus('Chưa mở được chia sẻ phiếu lương. Vui lòng thử lại.');
    }
  };

  if (screen === 'policies') {
    const departments = [...new Set(rows.map(row => departmentOf(row.emp)))];
    return <section className="pr-screen pr-content" data-payroll-screen="policies">
      <Card className="pr-notice" title="Chính sách theo bộ phận">
        <p>Mức lương, công chuẩn, phụ cấp, hoa hồng và tăng ca lấy từ hồ sơ Nhân sự của từng kỳ.</p>
      </Card>
      {departments.map(departmentName => {
        const members = rows.filter(row => departmentOf(row.emp) === departmentName);
        return <Card key={departmentName} title={departmentName}>
          <small>{members.length} người · {members.filter(row => missing.has(row.emp.id)).length} cần rà soát</small>
          {members.map(row => <div className="pr-policy-row" key={row.emp.id}>
            <div><strong>{row.emp.name}</strong><small>Lương cơ bản {money(row.emp.basicSalary)} · {row.emp.salaryMonthDays ? row.emp.salaryMonthDays + ' công chuẩn' : 'Công theo lịch tháng'}</small></div>
            {onOpenEmployeePolicy && <button type="button" className="pr-button pr-secondary" onClick={() => onOpenEmployeePolicy(row.emp.id)}>Hồ sơ</button>}
          </div>)}
        </Card>;
      })}
      {departments.length === 0 && <Card>Chưa có nhân sự trong bảng lương kỳ này.</Card>}
    </section>;
  }

  if (screen === 'carryover' || screen === 'history') return <section className="pr-screen" data-payroll-screen={screen}>
    {month}<div className="pr-content">
      {screen === 'carryover' ? <>
        <Card title="Nợ chuyển kỳ sau"><strong className="pr-key-value">{money(carryoverRows.reduce((sum, item) => sum + item.amount, 0))}</strong></Card>
        <Card><Lines rows={carryoverRows.map(item => [item.employeeName, money(item.amount), (item.persisted ? 'Áp dụng ' : 'Dự kiến áp dụng ') + monthTitle(item.targetMonthKey)])} />{carryoverRows.length === 0 && 'Không có khoản chuyển kỳ.'}</Card>
      </> : <Card title="Lịch sử chốt lương">
        {history.map(period => <button type="button" className="pr-history-row" key={period.id} onClick={() => { onMonthChange(period.monthKey); onScreenChange('overview'); }}>
          <span><strong>{monthTitle(period.monthKey)}</strong><small>{period.employeeCount || 0} nhân viên · Đã chốt</small></span><strong>{money(period.totals?.totalSalary)}</strong><ChevronRight size={16} />
        </button>)}
        {history.length === 0 && 'Chưa có kỳ lương đã chốt.'}
      </Card>}
    </div>
  </section>;

  if (screen === 'list') {
    const departments = [...new Set(rows.map(row => departmentOf(row.emp)))];
    const search = normalizeSearch(query);
    const filtered = rows.filter(row => (listTab === 'all' || stateOf(row) === listTab)
      && (department === 'all' || departmentOf(row.emp) === department)
      && (!search || normalizeSearch(row.emp?.name + ' ' + departmentOf(row.emp)).includes(search)));
    return <section className="pr-screen" data-payroll-screen="employees">
      <div className="pr-roster-tools">
        <label className="pr-search"><Search size={17} /><input type="search" data-hd-search-input="true" aria-label="Tìm tên hoặc bộ phận" placeholder="Tìm tên hoặc bộ phận" value={query} onChange={e => setQuery(e.target.value)} /></label>
        {filterOpen && <select aria-label="Bộ phận" value={department} onChange={e => setDepartment(e.target.value)}><option value="all">Tất cả bộ phận</option>{departments.map(item => <option key={item}>{item}</option>)}</select>}
        <div className="pr-tabs" role="tablist" aria-label="Tình trạng lương">{['all', 'ready', 'carry', 'review'].map(key =>
          <button type="button" key={key} role="tab" aria-selected={key === listTab} onClick={() => setListTab(key)}>{key === 'all' ? 'Tất cả' : stateShort[key]} {key === 'all' ? rows.length : statusCounts[key]}</button>
        )}</div>
      </div>
      <div className="pr-content">
        {canAdjustLockedPeriod && <p>Chọn nhân viên để xem và điều chỉnh phiếu lương đã chốt.</p>}
        {stateOrder.map(state => {
          const members = filtered.filter(row => stateOf(row) === state);
          return members.length > 0 && <section key={state}><h3 className="pr-group-label" data-tone={state}>{stateLabels[state]} ({members.length})</h3>
            <Card className="pr-employee-list">{members.map(row =>
              <button type="button" className="pr-employee-row" key={row.emp.id} onClick={() => openEmployee(row.emp.id)}>
                <span className="pr-avatar" aria-hidden="true">{initials(row.emp.name)}</span>
                <span><strong>{row.emp.name}</strong><small>{departmentOf(row.emp)}</small></span>
                <span data-tone={state}><strong>{state === 'carry' ? '−' + money(row.details.endingDebt) : money(row.details.netSalary)}</strong>
                  {state !== 'ready' && <small>{state === 'carry' ? 'Nợ chuyển kỳ sau' : 'Cần kiểm tra'}</small>}</span>
              </button>
            )}</Card>
          </section>;
        })}
        <p className="pr-list-count">{filtered.length ? 'Đang hiện ' + filtered.length + ' / ' + rows.length + ' nhân viên' : 'Không có nhân viên phù hợp.'}</p>
      </div>
      <Footer><div className="pr-footer-total"><small>Tổng thực trả</small><strong>{money(summary.payable)}</strong></div>
        {onOpenSettlements && <button type="button" className="pr-button pr-primary" onClick={onOpenSettlements}>Chi lương</button>}
      </Footer>
    </section>;
  }

  if (screen === 'debtLedger' && selectedRow) return <section className="pr-screen pr-content" data-payroll-screen="debt-ledger">
    <Tiles items={[['Phát sinh khấu trừ', money(d.badDebt)], ['Hoàn cấn trừ', money(d.customerDebtCredit), 'ready'], ['Công nợ dùng cấn trừ', money(debtBalance), 'carry']]} />
    {!isLocked && onSavePayrollCustomerDebtSelection ? <DebtCustomerSelection key={`${companyId}:${selectedEmployeeId}:${monthKey}`}
      employee={selectedEmployee} monthKey={monthKey} sources={debtSources} details={d} ready={dataReady} onSave={onSavePayrollCustomerDebtSelection} /> : <Card title="Công nợ theo khách hàng">
      <Lines rows={debtSources.map(source => [source.customerName || source.customerId, money(source.balance),
        d.customerDebtSelectedIds ? (d.customerDebtSelectedIds.includes(source.customerId) ? 'Đã chọn' : 'Ngoài cấn trừ') : undefined])} />
      {!debtSources.length && <p>Kỳ này chưa có chi tiết công nợ theo khách hàng.</p>}
    </Card>}
    <Card title="Đối chiếu theo kỳ"><Lines rows={[
      ['Công nợ kỳ trước', money(d.previousCustomerDebtBalance), d.customerDebtSourcePeriodId ? 'Theo kỳ đã chốt' : undefined],
      ['Phát sinh kỳ này', money(d.badDebt)],
      ['Hoàn cấn trừ qua lương', money(d.customerDebtCredit)],
      ['Nợ lương chuyển kỳ sau', money(d.endingDebt)],
    ]} /></Card>
    <Card className="pr-notice"><p>Số đã hoàn và số chuyển kỳ lấy từ kết quả đối chiếu của bảng lương. Chi tiết hiển thị theo khách hàng.</p></Card>
    <Footer><button type="button" className="pr-button pr-secondary" onClick={() => onScreenChange('detail')}>Về phiếu lương</button>
      <button type="button" className="pr-button pr-primary" disabled={!canShareSlip} onClick={() => downloadPayrollFile('doi-chieu-cong-no-' + monthKey + '.csv', buildPayrollCsv([selectedRow], monthKey, isLocked), 'text/csv;charset=utf-8')}>Xuất đối chiếu</button></Footer>
  </section>;

  if (screen === 'detail' && selectedRow) {
    const state = stateOf(selectedRow);
    const attendance = (d.attendanceEntries || []).filter(entry => entry.isPrimaryRole !== false);
    const overtime = Number(d.approvedOvertimeHours || 0) + Number(d.automaticOvertimeHours || 0);
    const lateDays = attendance.filter(entry => Number(entry.lateMinutes) > 0).length;
    const leaveDays = attendance.filter(entry => entry.status === 'leave' || entry.status === 'paid_leave').length;
    const earnedIncome = getPayrollEarnedIncome(d);
    const incomeRows = [
      ['Lương cơ bản', money(d.baseSalaryCalc), selectedEmployee.basicSalary ? money(selectedEmployee.basicSalary) + ' · ' + count(d.workDays) + ' công' : undefined],
      ['Phụ cấp cố định', money(d.supportSalary)], ['Lương trách nhiệm', money(d.responsibilitySalary)],
      ...(d.roleSalary ? [['Lương kiêm nhiệm', money(d.roleSalary)]] : []),
      ['Lương kinh nghiệm', money(d.experienceSalary), d.expMonths ? 'Thâm niên ' + d.expMonths + ' tháng' : undefined],
      ['Tăng ca · Thưởng · Hoa hồng', money(Number(d.overtimePay || 0) + Number(d.totalBonus || 0) + Number(d.commission || 0) + Number(d.tieredBonus || 0) + Number(d.evaluationBonus || 0))],
      ...(d.attendanceBonus != null ? [['Thưởng chuyên cần', money(d.attendanceBonus)]] : []),
      ...(d.customerDebtCredit > 0 ? [['Hoàn công nợ đã khấu trừ', money(d.customerDebtCredit)]] : []),
      ['Cộng thu nhập', money(d.grossSalary), undefined, 'ready'],
    ];
    const deductionRows = [
      ['Tạm ứng', money(d.totalAdvance)], ['Bảo hiểm (BHXH, BHYT, BHTN)', d.insuranceDeduction == null ? 'Chưa ghi nhận' : money(d.insuranceDeduction),
        d.socialInsurance != null ? ['BHXH ' + money(d.socialInsurance), 'BHYT ' + money(d.healthInsurance), 'BHTN ' + money(d.unemploymentInsurance)].join(' · ') : undefined],
      ['Thuế TNCN', d.personalIncomeTax == null ? 'Chưa ghi nhận' : money(d.personalIncomeTax)],
      ...(d.totalPenalty ? [['Phạt', money(d.totalPenalty)]] : []),
      ...(d.totalEmployeePurchase ? [['Mua hàng công ty', money(d.totalEmployeePurchase)]] : []),
      ...(d.openingDebtApplied ? [['Nợ kỳ trước đã trừ', money(d.openingDebtApplied)]] : []),
      ['Cộng khấu trừ', money(d.deductionTotal), undefined, 'review'],
    ];
    const bankNumber = String(selectedEmployee.salaryBankAccountNumber || '').replace(/\D/g, '');
    return <section className="pr-screen" data-payroll-screen="detail">
      {!carry && month}
      <div className="pr-content">
        {d.payrollSupplementReady === false && <Card className="pr-notice" title="Cần đối chiếu trước khi chi lương"><p>{d.payrollSupplementMessage}</p></Card>}
        <Card><div className="pr-balance">
          <div><small>Thực nhận</small><strong className="pr-key-value">{money(d.netSalary)}</strong></div>
          <span className="pr-pill" data-tone={state}>{state === 'ready' ? 'Nhận đủ' : stateLabels[state]}</span>
        </div>
        <Tiles items={carry ? [['Lương + hoa hồng', money(earnedIncome), 'ready'], ['Công nợ phụ trách', money(debtBalance), 'carry']]
          : [['Thu nhập', money(d.grossSalary), 'ready'], ['Khấu trừ', money(d.deductionTotal), 'review']]} />
        {selectedRow.latestAdjustment && <Lines rows={[
          ['Điều chỉnh lần ' + selectedRow.latestAdjustment.sequence, money(d.netSalary), selectedRow.latestAdjustment.reason],
        ]} />}
        {canAdjustLockedPeriod && selectedRow.snapshotId && <button type="button" className="pr-button pr-secondary pr-wide" disabled={!dataReady} onClick={() => onAdjustLockedSlip(selectedRow)}>Điều chỉnh phiếu lương</button>}
        </Card>

        {carry ? <>
          <Card title="Công nợ khách phụ trách">
            <Lines rows={[...debtSources.map(source => [source.customerName || source.customerId, money(source.balance)]), ['Công nợ phụ trách', money(debtBalance), undefined, 'carry']]} />
            <button type="button" className="pr-button pr-secondary pr-wide" onClick={() => onScreenChange('debtLedger')}>Xem sổ cấn trừ <ChevronRight size={16} /></button>
          </Card>
          <Card title="Đối trừ tháng này" className="pr-card-outline"><Lines rows={[
            ['Phát sinh công nợ kỳ này', money(d.badDebt)],
            ['Nợ kỳ trước đã trừ', money(d.openingDebtApplied)],
            ['Hoàn lại khoản đã trừ', money(d.customerDebtCredit)],
            ...(d.insuranceDeduction != null ? [['BH người lao động đóng', money(d.insuranceDeduction)], ['Thuế TNCN', money(d.personalIncomeTax)]] : []),
            ['Còn thiếu, chuyển sang ' + shiftPayrollMonth(monthKey, 1), money(d.endingDebt), undefined, 'carry'],
          ]} /></Card>
        </> : <>
          <Card title="Ngày công" action={<button type="button" className="pr-text-button" aria-expanded={showAttendance} onClick={() => setShowAttendance(value => !value)}>Bảng chấm công</button>}>
            <Tiles items={[[ 'Công', count(d.workDays)], ['Đi muộn', count(lateDays)], ['Tăng ca', count(overtime) + 'h'], ['Nghỉ phép', count(leaveDays)]]} />
            {showAttendance && (attendance.length ? <Lines rows={attendance.map(entry => [entry.date + (entry.workRole ? ' · ' + entry.workRole : ''), entry.checkIn && entry.checkOut ? entry.checkIn + ' – ' + entry.checkOut : entry.status === 'late' ? 'Đi muộn' : entry.status === 'present' ? 'Có mặt' : 'Thiếu giờ chấm'])} /> : <p>Chưa có bản ghi chấm công kỳ này.</p>)}
          </Card>
          <Card title="Thu nhập"><Lines rows={incomeRows} />
            {(d.roleSalaryRows || []).map(role => <small key={role.id || role.position}>{role.position} · {role.workDays || 0} ngày công · {money(role.calculatedAmount)}</small>)}
          </Card>
          <Card title="Khấu trừ" action={onOpenEmployeeDeductions && <button type="button" className="pr-text-button" onClick={() => onOpenEmployeeDeductions(selectedEmployee.id)}>Hồ sơ BH·Thuế</button>}>
            <Lines rows={[...deductionRows.slice(0, -1), ...(d.badDebt ? [['Công nợ khách hàng', money(d.badDebt)]] : []), deductionRows.at(-1)]} />
          </Card>
        </>}
        {!carry && debtSources.length > 0 && <button type="button" className="pr-button pr-secondary pr-wide" onClick={() => onScreenChange('debtLedger')}>Xem sổ cấn trừ <ChevronRight size={16} /></button>}
        {!isLocked && bankNumber && <Card><div className="pr-bank"><span className="pr-avatar">{selectedEmployee.salaryBankId || 'NH'}</span><span><strong>{selectedEmployee.salaryBankName || selectedEmployee.salaryBankId || 'Ngân hàng'} •••• {bankNumber.slice(-3)}</strong><small>Tài khoản nhận lương</small></span></div></Card>}
        {!isLocked && onOpenAdvance && <button type="button" className="pr-text-button" onClick={() => onOpenAdvance(selectedEmployee.id)}>Tạo lệnh ứng</button>}
        {onOpenEmployeePolicy && <button type="button" className="pr-text-button" onClick={() => onOpenEmployeePolicy(selectedEmployee.id)}>Mở cấu hình lương trong Nhân sự</button>}
        {shareStatus && <p role="status">{shareStatus}</p>}
      </div>
      <Footer><button type="button" className="pr-button pr-secondary" disabled={!canShareSlip} onClick={shareSlip}>Gửi phiếu lương</button>
        {carry ? <button type="button" className="pr-button pr-primary" onClick={() => onScreenChange('debtLedger')}>Xem đối trừ</button>
          : onOpenSettlements && <button type="button" className="pr-button pr-primary" onClick={onOpenSettlements}>Đối soát chi lương</button>}
      </Footer>
    </section>;
  }

  return <section className="pr-screen" data-payroll-screen="overview">
    {month}<div className="pr-content">
      <Card><small>{canViewCompany ? 'Tổng thực trả kỳ này' : 'Thực nhận kỳ này'}</small><strong className="pr-key-value">{money(summary.payable)}</strong>
        {rows.some(row => row.details?.payrollSupplementReady === false) && <small>Cần đối chiếu BH, thuế hoặc chuyên cần trước khi chốt.</small>}
        <Tiles items={[[ 'Thu nhập', count(summary.grossIncome), 'ready'], ['Khấu trừ', count(summary.totalDeductions), 'review'], ['Nhân viên', summary.employeeCount + ' người']]} />
      </Card>
      <Card title="Tiến độ kỳ lương"><div className="pr-progress-steps">
        {['Chấm công', 'Kiểm tra', 'Chốt', 'Chi trả'].map((step, index) => <div key={step} data-current={index === (isLocked ? 3 : attendanceReady ? 1 : 0) || undefined} data-complete={index < (isLocked ? 3 : attendanceReady ? 1 : 0) || undefined}>
          <span>{index < (isLocked ? 3 : attendanceReady ? 1 : 0) ? <Check size={15} /> : index + 1}</span><small>{step}</small>
        </div>)}
      </div>
      {canAdjustLockedPeriod && <button type="button" className="pr-button pr-secondary pr-wide" disabled={!dataReady || !rows.some(row => row.snapshotId)} onClick={() => openRoster('all')}>Điều chỉnh kỳ lương</button>}
      {showRestore && !activeRestore && <button type="button" className="pr-button pr-secondary pr-wide" disabled={!dataReady}
        onClick={() => {
          setRestoreFeedback(null);
          setRestoreDraft({ monthKey, companyId, expectedAdjustmentId: lockedPeriod.lastAdjustmentId, requestId: crypto.randomUUID(), reason: '' });
        }}>Khôi phục bản đã chốt</button>}
      {showRestore && activeRestore && <form className="pr-restore-form" onSubmit={submitRestore} aria-label="Khôi phục kỳ lương">
        <strong>Khôi phục {label.toLowerCase()}</strong>
        <p>Đưa thực nhận và nợ chuyển kỳ của các phiếu đã điều chỉnh về số liệu chốt gốc. Lịch sử điều chỉnh vẫn được lưu.</p>
        <label>Lý do khôi phục
          <textarea required maxLength={500} value={activeRestore.reason} disabled={restoring}
            onChange={event => setRestoreDraft({ ...activeRestore, reason: event.target.value })} />
        </label>
        <div className="pr-restore-actions">
          <button type="button" className="pr-button pr-secondary" disabled={restoring} onClick={() => {
            setRestoreDraft(null);
            setRestoreFeedback(null);
          }}>Hủy</button>
          <button type="submit" className="pr-button pr-primary" disabled={restoring || !dataReady || !activeRestore.reason.trim()}>
            {restoring ? 'Đang khôi phục…' : 'Xác nhận khôi phục'}
          </button>
        </div>
      </form>}
      {restoreFeedback?.monthKey === monthKey && restoreFeedback.companyId === companyId
        ? <p role="status">{restoreFeedback.message}</p>
        : canManage && isRestored && <p>Đã khôi phục số liệu gốc của kỳ lương.</p>}
      </Card>
      {canManage && <button type="button" className="pr-card pr-policy-link" onClick={() => onScreenChange('policies')}>
        <span className="pr-avatar"><FileText size={18} /></span><span><strong>Chính sách lương</strong><small>Theo hồ sơ từng bộ phận</small></span><ChevronRight size={17} />
      </button>}
      <Card title="Tình trạng nhân viên" action={<button type="button" className="pr-text-button" onClick={() => openRoster('all')}>Xem cả {rows.length} <ChevronRight size={14} /></button>}>
        <div className="pr-status-bar" aria-hidden="true">{['ready', 'carry', 'review'].map(state => <span key={state} data-tone={state} style={{ flexGrow: statusCounts[state] }} />)}</div>
        {['ready', 'carry', 'review'].map(state => <button type="button" key={state} className="pr-status-row" onClick={() => openRoster(state)}>
          <span data-tone={state} className="pr-dot" /><span>{stateLabels[state]}</span><strong>{statusCounts[state]}</strong>
        </button>)}
      </Card>
      <Card title="Chi tiết các khoản">
        <h4 className="pr-section-tag">Thu nhập</h4>
        <Lines rows={[[ 'Lương cơ bản', money(summary.baseSalary)], ['Phụ cấp & kinh nghiệm', money(summary.allowances)],
          ['Tăng ca', money(summary.overtime)], ['Thưởng', money(summary.bonus)], ...(summary.attendanceBonus ? [['Thưởng chuyên cần', money(summary.attendanceBonus)]] : []), ...(summary.commission ? [['Hoa hồng', money(summary.commission)]] : []),
          ...(summary.debtCredits ? [['Hoàn công nợ đã khấu trừ', money(summary.debtCredits)]] : [])]} />
        <h4 className="pr-section-tag" data-tone="review">Khấu trừ</h4>
        <Lines rows={[[ 'Bảo hiểm (BHXH, BHYT, BHTN)', summary.insuranceRecorded ? money(summary.insurance) : 'Chưa ghi nhận'],
          ['Thuế TNCN', summary.taxRecorded ? money(summary.tax) : 'Chưa ghi nhận'],
          ['Tạm ứng trong kỳ', money(summary.totalAdvance)], ['Nợ kỳ trước đã trừ', money(summary.openingDebtApplied)],
          ...(summary.otherDeductions ? [['Khấu trừ khác', money(summary.otherDeductions)]] : [])]} />
      </Card>
      {summary.carryForward > 0 && <button type="button" className="pr-card pr-carry-link" onClick={() => onScreenChange('carryover')}><span>Xem nợ chuyển kỳ sau</span><strong>{money(summary.carryForward)}</strong><ChevronRight size={16} /></button>}
      {previousPeriodNotice}
      {policyNotice}
      {canManage && history.length > 0 && <button type="button" className="pr-text-button" onClick={() => onScreenChange('history')}>Lịch sử chốt lương <ChevronDown size={15} /></button>}
    </div>
    {canManage && <Footer note={isLocked ? 'Đã khóa số liệu kỳ này' : 'Chốt từ ' + closeDateLabel + ' · Kiểm tra trước khi khóa'}>
      <button type="button" className="pr-button pr-secondary" disabled={!dataReady || rows.length === 0} onClick={exportPayroll}><ArrowDownToLine size={16} />Xuất file</button>
      {isLocked ? (onOpenSettlements && <button type="button" className="pr-button pr-primary" onClick={onOpenSettlements}>Chi lương</button>)
        : <button type="button" disabled={!canReviewClose} className="pr-button pr-primary" onClick={onCloseRequest}><LockKeyhole size={16} />Kiểm tra &amp; chốt</button>}
    </Footer>}
  </section>;
}
