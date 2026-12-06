import { attendanceCashBonus } from '../../utils/payrollSupplements.js';

const numberFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
export const profileNumber = value => numberFormatter.format(value);
export const profileMoney = value => `${profileNumber(Math.round(value || 0))} đ`;
export const profileDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value.split('-').reverse().join('/') : '';
};

const text = (value, max = 200) => String(value ?? '').trim().slice(0, max);
const digits = (value, max) => text(value, 100).replace(/[^0-9]/g, '').slice(0, max);
const number = (value, max = 1e9) => value === '' || value == null ? '' : Math.max(0, Math.min(max, Number(value) || 0));
const choice = (value, values, fallback = '') => values.includes(value) ? value : fallback;
const date = value => profileDate(value) ? value : '';
const rows = (value, fields) => Array.isArray(value) ? value.slice(0, 24).filter(Boolean).map(fields) : [];

export function normalizeEmployeeProfileDetails(value = {}) {
  return {
    birthDate: date(value.birthDate),
    gender: choice(value.gender, ['male', 'female']),
    citizenId: digits(value.citizenId, 12),
    citizenIssuedAt: date(value.citizenIssuedAt),
    emergencyContact: text(value.emergencyContact),
    address: text(value.address, 400),
    employmentStatus: choice(value.employmentStatus, ['probation', 'active', 'departed']),
    contractType: choice(value.contractType, ['fixed', 'indefinite', 'probation'], 'fixed'),
    contractSignedAt: date(value.contractSignedAt),
    contractEndsAt: date(value.contractEndsAt),
    driverLicenseClass: text(value.driverLicenseClass, 30),
    driverLicenseExpiresAt: date(value.driverLicenseExpiresAt),
    commitments: rows(value.commitments, row => ({
      id: text(row.id, 80), title: text(row.title), description: text(row.description, 400),
      enabled: row.enabled !== false,
      duration: number(row.duration ?? row.days, 3650),
      unit: choice(row.unit, ['days', 'hours'], 'days'),
      signedAt: date(row.signedAt),
    })).filter(row => row.title),
    commitmentSignedAt: date(value.commitmentSignedAt),
    commitmentReviewPending: value.commitmentReviewPending === true,
    rulesSignedAt: date(value.rulesSignedAt),
    violations: rows(value.violations, row => ({ id: text(row.id, 80), title: text(row.title), occurredAt: date(row.occurredAt) })).filter(row => row.title),
    leaveDays: number(value.leaveDays, 366),
    leaveAccrual: choice(value.leaveAccrual, ['monthly', 'yearly'], 'monthly'),
    leaveSeniorityDays: number(value.leaveSeniorityDays, 30),
    carryOverLeave: value.carryOverLeave === true,
    attendanceBonus: number(value.attendanceBonus),
    attendanceRequiredDays: number(value.attendanceRequiredDays, 31),
    bonusReductions: rows(value.bonusReductions, row => ({ id: text(row.id, 80), minutes: number(row.minutes, 1440), amount: number(row.amount) })).filter(row => row.minutes > 0 && row.amount > 0),
    insuranceEnabled: value.insuranceEnabled === true,
    insuranceNumber: digits(value.insuranceNumber, 10),
    insuranceBase: number(value.insuranceBase),
    insuranceRegion: choice(value.insuranceRegion, ['1', '2', '3', '4']),
    insurancePauseMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(value.insurancePauseMonth) ? value.insurancePauseMonth : '',
    taxNumber: digits(value.taxNumber, 13),
    taxMethod: choice(value.taxMethod, ['progressive', 'flat10', 'exempt'], 'progressive'),
    payrollEffectiveMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(value.payrollEffectiveMonth) ? value.payrollEffectiveMonth : '',
    payrollPersonalDeduction: value.payrollPersonalDeduction !== false,
    payrollExemptConfirmed: value.payrollExemptConfirmed === true,
    payrollSinglePayment: value.payrollSinglePayment === true,
    dependents: rows(value.dependents, row => ({ id: text(row.id, 80), name: text(row.name), from: date(row.from), to: date(row.to) })).filter(row => row.name),
  };
}

export const employmentLabels = { probation: 'Thử việc', active: 'Chính thức', departed: 'Đã nghỉ' };
export const contractLabels = { fixed: 'HĐLĐ xác định thời hạn', indefinite: 'HĐLĐ không xác định thời hạn', probation: 'Hợp đồng thử việc' };

const commitmentTemplates = [
  { id:'notice', title:'Báo trước khi nghỉ việc', description:'Báo trước theo loại hợp đồng, công việc và trường hợp áp dụng theo pháp luật.' },
  { id:'cash', title:'Nộp tiền hàng thu hộ', description:'Nộp đủ, đúng hạn cho thủ quỹ và giữ phiếu thu đối chiếu.', duration:24, unit:'hours' },
  { id:'delivery', title:'Giao hàng đúng, đủ', description:'Có xác nhận của khách. Báo thiếu hàng hoặc hư hỏng theo nội quy.' },
  { id:'assets', title:'Bàn giao tài sản được cấp', description:'Nhận và trả xe, điện thoại, đồng phục theo biên bản.' },
  { id:'safety', title:'An toàn khi lái xe', description:'Không uống rượu bia khi lái xe, không chở quá tải và tuân thủ luật giao thông.' },
  { id:'privacy', title:'Bảo mật thông tin', description:'Bảo mật giá bán, danh sách khách hàng và công nợ.' },
];

export function employeeCommitments(saved, isDriver) {
  const available = [...(Array.isArray(saved) ? saved : [])];
  const templates = isDriver ? commitmentTemplates : commitmentTemplates.filter(item => ['notice','assets','privacy'].includes(item.id));
  const missingBudget = Math.max(0, 24 - available.length);
  let added = 0;
  const selected = templates.flatMap(template => {
    const index = available.findIndex(item => item.id === template.id || item.title.toLocaleLowerCase('vi') === template.title.toLocaleLowerCase('vi'));
    if (index < 0 && added >= missingBudget) return [];
    if (index < 0) added++;
    const existing = index < 0 ? null : available.splice(index, 1)[0];
    return [{
      ...template, ...existing, id: template.id, template: true,
      description: template.id === 'notice' ? template.description : (existing?.description || template.description),
      duration: existing?.duration ?? template.duration ?? '',
      unit: existing?.duration === '' || existing?.duration == null ? (template.unit || 'days') : existing.unit,
      enabled: existing?.enabled !== false,
      signedAt: existing?.signedAt || '',
    }];
  });
  return [...selected, ...available.map(row => ({ ...row, template: false }))];
}

export function daysUntilProfileDate(dateKey, today) {
  if (!profileDate(dateKey) || !profileDate(today)) return null;
  const days = Math.round((Date.parse(dateKey) - Date.parse(today)) / 86400000);
  return Number.isFinite(days) ? days : null;
}

export function licenseExpiryLabel(expiry, today) {
  const days = daysUntilProfileDate(expiry, today);
  if (days == null) return '';
  if (days < 0) return 'Giấy phép đã hết hạn';
  if (days === 0) return 'Giấy phép hết hạn hôm nay';
  return days <= 30 ? `Giấy phép còn ${days} ngày` : '';
}

export function estimateAttendanceBonus(details, monthlyLateMinutes) {
  return attendanceCashBonus(details.attendanceBonus, normalizeEmployeeProfileDetails(details).bonusReductions, monthlyLateMinutes);
}

export function profileShiftMinutes(start, end) {
  if (![start, end].every(value => /^\d{2}:\d{2}$/.test(value || ''))) return 0;
  const toMinutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  return (toMinutes(end) - toMinutes(start) + 1440) % 1440;
}

export function profileTenure(start, today) {
  if (!profileDate(start) || !profileDate(today) || start > today) return { months: 0, days: 0 };
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  let months = (ty - sy) * 12 + tm - sm;
  const anniversary = (count) => {
    const monthLast = new Date(Date.UTC(sy, sm + count, 0)).getUTCDate();
    return Date.UTC(sy, sm + count - 1, Math.min(sd, monthLast));
  };
  const now = Date.UTC(ty, tm - 1, td);
  if (anniversary(months) > now) months--;
  return { months, days: Math.round((now - anniversary(months)) / 86400000) };
}

export function profileSalary(draft, today) {
  const tenure = profileTenure(draft.startDate, today);
  const cycleMonths = { months: 1, quarters: 3, years: 12 }[draft.experienceSalaryPeriod] || 1;
  const experience = Math.floor(tenure.months / cycleMonths) * (Number(draft.experienceSalary) || 0);
  const components = [draft.basicSalary, draft.supportSalary, draft.responsibilitySalary, experience].map(value => Number(value) || 0);
  return { tenure, experience, cycles: Math.floor(tenure.months / cycleMonths), components, total: components.reduce((sum, value) => sum + value, 0) };
}

export function estimateEmployeeDeductions(details, fixedIncome, month) {
  const base = details.insuranceEnabled ? (Number(details.insuranceBase) || fixedIncome) : 0;
  const contributions = [
    ['BHXH', 8, 17.5], ['BHYT', 1.5, 3], ['BHTN', 1, 1],
  ].map(([label, employeeRate, companyRate]) => ({
    label, employeeRate, companyRate,
    employee: Math.round(base * employeeRate / 100),
    company: Math.round(base * companyRate / 100),
  }));
  const employeeTotal = contributions.reduce((sum, row) => sum + row.employee, 0);
  const companyTotal = contributions.reduce((sum, row) => sum + row.company, 0);
  const dependentCount = (details.dependents || []).filter(row => row.name.trim()
    && (!row.from || row.from.slice(0, 7) <= month) && (!row.to || row.to.slice(0, 7) >= month)).length;
  const progressive = details.taxMethod === 'progressive';
  const personalDeduction = progressive ? 15500000 : 0;
  const dependentDeduction = progressive ? dependentCount * 6200000 : 0;
  const taxable = Math.max(0, fixedIncome - employeeTotal - personalDeduction - dependentDeduction);
  const brackets = [[10000000, .05], [30000000, .1], [60000000, .2], [100000000, .3], [Infinity, .35]];
  const tax = progressive ? brackets.reduce((sum, [to, rate], index) =>
    sum + Math.max(0, Math.min(taxable, to) - (brackets[index - 1]?.[0] || 0)) * rate, 0)
    : details.taxMethod === 'flat10' && fixedIncome >= 5000000 ? fixedIncome * .1 : 0;
  return { base, contributions, employeeTotal, companyTotal, dependentCount, personalDeduction, dependentDeduction, tax: Math.round(tax) };
}
