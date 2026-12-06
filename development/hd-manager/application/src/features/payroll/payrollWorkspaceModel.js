export const getPayrollEmployeeState = (row = {}) => {
  const details = row.details || {};
  if (row.snapshotNeedsReview || details.payrollSupplementReady === false || !Number.isFinite(Number(details.netSalary))) return 'review';
  if (Number(details.endingDebt || 0) > 0) return 'carry';
  return 'ready';
};

export const summarizePayrollWorkspace = (rows = []) => {
  const summary = {
    employeeCount: rows.length,
    workDays: 0,
    baseSalary: 0,
    allowances: 0,
    bonus: 0,
    attendanceBonus: 0,
    penalty: 0,
    totalAdvance: 0,
    totalDeductions: 0,
    grossIncome: 0,
    overtime: 0,
    commission: 0,
    debtCredits: 0,
    openingDebtApplied: 0,
    otherDeductions: 0,
    insurance: 0,
    tax: 0,
    insuranceRecorded: false,
    taxRecorded: false,
    payable: 0,
    carryForward: 0,
    readyCount: 0,
    carryCount: 0,
    reviewCount: 0
  };

  rows.forEach(row => {
    const details = row.details || {};
    const amount = key => Number(details[key] || 0);
    summary.workDays += amount('workDays');
    summary.baseSalary += amount('baseSalaryCalc');
    summary.allowances += amount('supportSalary') + amount('responsibilitySalary')
      + amount('roleSalary') + amount('experienceSalary');
    summary.bonus += amount('totalBonus') + amount('evaluationBonus');
    summary.attendanceBonus += amount('attendanceBonus');
    summary.penalty += amount('totalPenalty');
    summary.totalAdvance += amount('totalAdvance');
    summary.totalDeductions += amount('deductionTotal');
    summary.grossIncome += amount('grossSalary');
    summary.overtime += amount('overtimePay');
    summary.commission += amount('commission');
    summary.debtCredits += amount('customerDebtCredit');
    summary.openingDebtApplied += amount('openingDebtApplied');
    summary.otherDeductions += amount('totalPenalty') + amount('totalEmployeePurchase') + amount('badDebt');
    summary.insurance += amount('insuranceDeduction');
    summary.tax += amount('personalIncomeTax');
    summary.insuranceRecorded ||= details.insuranceDeduction != null;
    summary.taxRecorded ||= details.personalIncomeTax != null;
    summary.payable += amount('netSalary');
    summary.carryForward += amount('endingDebt');
    summary[`${getPayrollEmployeeState(row)}Count`] += 1;
  });
  return summary;
};

export function buildPayrollCsv(rows, monthKey, isLocked) {
  const csvText = value => {
    const cell = String(value ?? '');
    return '"' + (/^[\s]*[=+@-]/.test(cell) ? "'" : '') + cell.replaceAll('"', '""') + '"';
  };
  const amount = value => value == null || !Number.isFinite(Number(value)) ? '' : Math.round(Number(value));
  const header = ['Tháng', 'Trạng thái kỳ', 'Nhân viên', 'Bộ phận', 'Ngày công', 'Thu nhập', 'Khấu trừ', 'Thực nhận', 'Nợ chuyển kỳ', 'Công nợ khách phụ trách', 'Hoàn do khách trả', 'Thưởng chuyên cần', 'BH người lao động đóng', 'Thuế TNCN'];
  const lines = rows.map(({ emp, details }) => [
    csvText(monthKey), csvText(isLocked ? 'Đã chốt' : 'Tạm tính'), csvText(emp?.name), csvText(emp?.position || emp?.department),
    Number.isFinite(details?.workDays) ? details.workDays : '', amount(details?.grossSalary), amount(details?.deductionTotal),
    amount(details?.netSalary), amount(details?.endingDebt), amount(details?.customerDebtBalance), amount(details?.customerDebtCredit),
    amount(details?.attendanceBonus), amount(details?.insuranceDeduction), amount(details?.personalIncomeTax),
  ].join(','));
  return '\uFEFF' + [header.map(csvText).join(','), ...lines].join('\r\n');
}

export const getPayrollMonthRange = (monthKey = '') => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) return null;
  const [year, month] = monthKey.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    label: `Tháng ${month}, ${year}`,
    firstLabel: `01/${`${month}`.padStart(2, '0')}/${year}`,
    lastLabel: `${lastDay}/${`${month}`.padStart(2, '0')}/${year}`
  };
};

export const shiftPayrollMonth = (monthKey = '', offset = 0) => {
  if (!getPayrollMonthRange(monthKey)) return '';
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(year, month - 1 + offset, 1);
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}`;
};

export const getPayrollCarryoverRows = ({
  carryovers = [], rows = [], employees = [], companyId = '', monthKey = '', isLocked = false
} = {}) => {
  const employeeNames = new Map(employees
    .filter(employee => employee?.id && `${employee.companyId || ''}` === `${companyId}`)
    .map(employee => [employee.id, employee.name || employee.displayName || employee.id]));
  rows.forEach(row => {
    if (row.emp?.id && row.emp.name) employeeNames.set(row.emp.id, row.emp.name);
  });
  const targetMonthKey = shiftPayrollMonth(monthKey, 1);

  if (isLocked) {
    return carryovers
      .filter(item => !item?.isArchived && `${item.companyId || ''}` === `${companyId}`
        && item.sourceMonthKey === monthKey && item.targetMonthKey === targetMonthKey
        && Number(item.amount) > 0)
      .map(item => ({
        id: item.id,
        employeeId: item.employeeId,
        employeeName: employeeNames.get(item.employeeId) || item.employeeId,
        amount: Number(item.amount),
        sourceMonthKey: item.sourceMonthKey,
        targetMonthKey: item.targetMonthKey,
        status: item.status === 'APPLIED' ? 'applied'
          : item.status === 'CANCELLED' ? 'cancelled' : 'open',
        persisted: true
      }));
  }

  return rows
    .filter(row => row.emp?.id && Number(row.details?.endingDebt) > 0)
    .map(row => ({
      id: `preview-${row.emp.id}`,
      employeeId: row.emp.id,
      employeeName: employeeNames.get(row.emp.id) || row.emp.id,
      amount: Number(row.details.endingDebt),
      sourceMonthKey: monthKey,
      targetMonthKey,
      status: 'pending_close',
      persisted: false
    }));
};
