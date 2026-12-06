// Payroll withholding for Vietnam from July 2026. Freeze the calculated amounts with the payroll snapshot.
// PIT: 112/VBHN-VPQH, arts. 8–10; 253/2026/NĐ-CP, arts. 26 & 50.
// Employee insurance: 41/2024/QH15, arts. 31 & 33; 188/2025/NĐ-CP, art. 6;
// 74/2025/QH15, art. 34; 374/2025/NĐ-CP, art. 3; 161/2026/NĐ-CP and 293/2025/NĐ-CP.
export const PAYROLL_SUPPLEMENT_FROM = '2026-07';
export const PAYROLL_SUPPLEMENT_CALCULATION_VERSION = 'VN_2026_07_V1';
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const REGION_MINIMUM_WAGE = { '1': 5310000, '2': 4730000, '3': 4140000, '4': 3700000 };
const INSURANCE_REFERENCE = 2530000;
const TAX_BRACKETS = [[10000000, 5], [30000000, 10], [60000000, 20], [100000000, 30], [Infinity, 35]];
const money = value => Math.max(0, Math.round(Number(value) || 0));
const roundRate = (amount, basisPoints) => Math.floor((amount * basisPoints + 5000) / 10000);

export const payrollSupplementPolicyKey = policy => JSON.stringify(policy, (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
  ? Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right))) : value);

export function attendanceCashBonus(amount, tiers, lateMinutes) {
  const orderedTiers = [...tiers].sort((left, right) => right.minutes - left.minutes || right.amount - left.amount);
  const reduced = lateMinutes.reduce((sum, minutes) => sum + money(orderedTiers.find(tier => minutes >= tier.minutes)?.amount), 0);
  return Math.max(0, money(amount) - reduced);
}

// Copy calculation inputs only. Employee and dependent identity fields stay in the private personnel profile.
export function buildPayrollSupplementPolicy(details) {
  const effectiveMonth = details?.payrollEffectiveMonth || '';
  if (!effectiveMonth) return null;
  const insuranceEnabled = details.insuranceEnabled === true;
  const insuranceBase = insuranceEnabled ? money(details.insuranceBase) : 0;
  const insuranceRegion = insuranceEnabled ? String(details.insuranceRegion || '') : '';
  const insurancePauseMonth = insuranceEnabled ? details.insurancePauseMonth || '' : '';
  const taxMethod = details.taxMethod || 'progressive';
  const attendanceBonus = money(details.attendanceBonus);
  const attendanceRequiredDays = Number(details.attendanceRequiredDays || 0);
  if (!MONTH.test(effectiveMonth) || effectiveMonth < PAYROLL_SUPPLEMENT_FROM) throw Error('Chọn kỳ áp dụng tự động từ tháng 07/2026.');
  if (insuranceEnabled && (!REGION_MINIMUM_WAGE[insuranceRegion] || insuranceBase < INSURANCE_REFERENCE)) {
    throw Error('Nhập mức lương đóng bảo hiểm hợp lệ và chọn vùng đóng BHTN.');
  }
  if (insurancePauseMonth && (!MONTH.test(insurancePauseMonth) || insurancePauseMonth < effectiveMonth)) throw Error('Tháng tạm dừng bảo hiểm phải từ kỳ áp dụng trở đi.');
  if (!['progressive', 'flat10', 'exempt'].includes(taxMethod)) throw Error('Cách khấu trừ thuế chưa được hỗ trợ.');
  if (taxMethod === 'flat10' && details.payrollSinglePayment !== true) throw Error('Xác nhận mỗi kỳ có một lần chi trả đối với khấu trừ 10%.');
  if (taxMethod === 'exempt' && details.payrollExemptConfirmed !== true) throw Error('Xác nhận hồ sơ đủ điều kiện tạm chưa khấu trừ thuế.');
  if (!Number.isInteger(attendanceRequiredDays) || attendanceRequiredDays < 0 || attendanceRequiredDays > 31) throw Error('Số công tối thiểu để thưởng phải từ 0 đến 31.');
  const dependentPeriods = taxMethod === 'progressive' ? (details.dependents || []).filter(row => row.name?.trim())
    .map(row => ({ from: row.from?.slice(0, 7) || '', to: row.to?.slice(0, 7) || '' })) : [];
  if (dependentPeriods.some(({ from, to }) => !MONTH.test(from) || (to && (!MONTH.test(to) || to < from)))) {
    throw Error('Kiểm tra thời hạn giảm trừ của người phụ thuộc đã đăng ký.');
  }
  const bonusReductions = (details.bonusReductions || []).map(({ minutes, amount }) => ({ minutes: Number(minutes), amount: money(amount) }));
  if (new Set(bonusReductions.map(tier => tier.minutes)).size !== bonusReductions.length) throw Error('Hai mốc đi muộn đang dùng cùng số phút.');
  return { effectiveMonth, insuranceEnabled, insuranceBase, insuranceRegion, insurancePauseMonth, taxMethod,
    selfDeduction: taxMethod === 'progressive' && details.payrollPersonalDeduction !== false,
    dependentPeriods, attendanceBonus, attendanceRequiredDays, bonusReductions };
}

export function payrollSupplementApplies(employee, monthKey) {
  const start = employee?.payrollSupplementStartMonth;
  return typeof start === 'string' && MONTH.test(start) && start <= monthKey;
}

export function payrollSupplementReady(employee, monthKey, details) {
  return !payrollSupplementApplies(employee, monthKey) || (
    details?.payrollSupplementReady === true && details.payrollSupplementRevision === employee.payrollSupplementRevision
  );
}

export function resolvePayrollSupplementPolicy(employee, monthKey, record) {
  if (!payrollSupplementApplies(employee, monthKey) || record?.employeeId !== employee.id
    || record.companyId !== employee.companyId || record.revision !== employee.payrollSupplementRevision || !Array.isArray(record.versions)) return null;
  return record.versions.reduce((latest, version) => version.effectiveMonth <= monthKey
    && (!latest || version.effectiveMonth > latest.effectiveMonth) ? version : latest, null);
}

function statutoryAmounts(policy, monthKey, grossTaxable, onePaymentTaxable) {
  const base = policy.insuranceEnabled && policy.insurancePauseMonth !== monthKey ? policy.insuranceBase : 0;
  const healthAndSocialBase = Math.min(base, INSURANCE_REFERENCE * 20);
  const unemploymentBase = base ? Math.min(base, REGION_MINIMUM_WAGE[policy.insuranceRegion] * 20) : 0;
  const socialInsurance = roundRate(healthAndSocialBase, 800);
  const healthInsurance = roundRate(healthAndSocialBase, 150);
  const unemploymentInsurance = roundRate(unemploymentBase, 100);
  const insuranceDeduction = socialInsurance + healthInsurance + unemploymentInsurance;
  const dependentCount = policy.dependentPeriods.filter(({ from, to }) => from <= monthKey && (!to || monthKey <= to)).length;
  const taxableAfterRelief = Math.max(0, grossTaxable - insuranceDeduction - (policy.selfDeduction ? 15500000 : 0) - dependentCount * 6200000);
  const taxHundredths = TAX_BRACKETS.reduce((sum, [upper, rate], index) => {
    const slice = Math.max(0, Math.min(taxableAfterRelief, upper) - (TAX_BRACKETS[index - 1]?.[0] || 0));
    return sum + slice * rate;
  }, 0);
  const personalIncomeTax = policy.taxMethod === 'progressive' ? Math.floor((taxHundredths + 50) / 100)
    : policy.taxMethod === 'flat10' && onePaymentTaxable >= 5000000 ? roundRate(onePaymentTaxable, 1000) : 0;
  return { socialInsurance, healthInsurance, unemploymentInsurance, insuranceDeduction, personalIncomeTax,
    taxablePayrollIncome: grossTaxable, taxDependentCount: dependentCount };
}

export function applyPayrollSupplements(details, employee, monthKey, record, attendanceReady) {
  if (!details || !payrollSupplementApplies(employee, monthKey)) return details;
  if (details.payrollSupplementReady === true && details.payrollSupplementRevision === employee.payrollSupplementRevision) return details;
  const policy = resolvePayrollSupplementPolicy(employee, monthKey, record);
  const pending = payrollSupplementMessage => ({ ...details, payrollSupplementReady: false, payrollSupplementMessage });
  if (!policy || !Array.isArray(policy.dependentPeriods) || !Array.isArray(policy.bonusReductions)) return pending('Chưa xác nhận được cấu hình bảo hiểm, thuế và chuyên cần từ Nhân sự.');
  if (!Number.isSafeInteger(details.grossSalary) || !Number.isSafeInteger(details.deductionTotal)) return pending('Cần đối chiếu tổng thu nhập và khấu trừ trước khi tính.');
  if (policy.attendanceBonus > 0 && !attendanceReady) return pending('Chờ dữ liệu Chấm công để tính thưởng chuyên cần.');
  if (policy.taxMethod === 'flat10' && details.totalAdvance > 0) return pending('Kỳ có tạm ứng. Cần đối chiếu thuế 10% theo từng lần chi trả.');
  const primaryDays = new Map();
  for (const entry of details.attendanceEntries || []) {
    if (!entry.date || entry.isPrimaryRole === false || !['present', 'late'].includes(entry.status)) continue;
    primaryDays.set(entry.date, Math.max(primaryDays.get(entry.date) || 0, Number(entry.lateMinutes) || 0));
  }
  const attendanceBonus = details.workDays > 0 && details.workDays >= policy.attendanceRequiredDays
    ? attendanceCashBonus(policy.attendanceBonus, policy.bonusReductions, [...primaryDays.values()]) : 0;
  const grossSalary = details.grossSalary + attendanceBonus;
  // Customer debt repayment returns an earlier deduction. Statutory overtime is tax-exempt in this regime.
  const grossTaxable = money(grossSalary - money(details.customerDebtCredit) - money(details.overtimePay));
  const statutory = statutoryAmounts(policy, monthKey, grossTaxable, grossTaxable);
  const deductionTotal = details.deductionTotal + statutory.insuranceDeduction + statutory.personalIncomeTax;
  return { ...details, ...statutory, attendanceBonus, grossSalary, deductionTotal, netSalary: grossSalary - deductionTotal,
    payrollSupplementCalculationVersion: PAYROLL_SUPPLEMENT_CALCULATION_VERSION,
    payrollSupplementReady: true, payrollSupplementRevision: record.revision, payrollSupplementMonth: policy.effectiveMonth };
}
