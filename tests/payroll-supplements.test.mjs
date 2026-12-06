import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPayrollSupplementPolicy, applyPayrollSupplements, payrollSupplementReady } from '../src/utils/payrollSupplements.js';
import { applyPayrollOpeningDebtToSalaryDetails } from '../src/utils/payrollDebtCarryover.js';

const month = '2026-12';
const employee = { id: 'driver', companyId: 'tenant', payrollSupplementStartMonth: '2026-07', payrollSupplementRevision: 2 };
const profile = {
  payrollEffectiveMonth: '2026-07', insuranceEnabled: true, insuranceBase: 10000000, insuranceRegion: '1',
  taxMethod: 'progressive', attendanceBonus: 400000, attendanceRequiredDays: 4,
  bonusReductions: [{ minutes: 5, amount: 20000 }, { minutes: 15, amount: 60000 }],
  citizenId: '013456789123', taxNumber: '0321654987',
  dependents: [{ name: 'Hồ sơ riêng tư', from: '2026-12-10' }, { name: 'Hết hạn', from: '2026-06-01', to: '2026-11-30' }]
};
const record = (...versions) => ({ employeeId: employee.id, companyId: employee.companyId, revision: 2, versions });
const base = {
  grossSalary: 40500000, deductionTotal: 1000000, netSalary: 39500000, workDays: 4,
  customerDebtCredit: 500000, overtimePay: 1000000,
  attendanceEntries: [
    { date: '2026-12-01', status: 'late', lateMinutes: 6 },
    { date: '2026-12-02', status: 'late', lateMinutes: 17 },
    { date: '2026-12-02', status: 'late', lateMinutes: 25, isPrimaryRole: false },
    { date: '2026-12-02', status: 'late', lateMinutes: 10 },
    { date: '2026-12-03', status: 'present', lateMinutes: 0 },
    { date: '2026-12-04', status: 'present', lateMinutes: 0 },
  ],
};

test('Takes confirmed policy and actual attendance into net pay exactly once', () => {
  const policy = buildPayrollSupplementPolicy(profile);
  assert.doesNotMatch(JSON.stringify(policy), /Hồ sơ riêng tư|013456789123|0321654987|Hết hạn/);
  const calculated = applyPayrollSupplements(base, employee, month, record(policy), true);
  assert.deepEqual([calculated.attendanceBonus, calculated.grossSalary, calculated.insuranceDeduction,
    calculated.taxDependentCount, calculated.personalIncomeTax, calculated.deductionTotal, calculated.netSalary],
  [320000, 40820000, 1050000, 1, 1157000, 3207000, 37613000]);
  assert.equal(applyPayrollOpeningDebtToSalaryDetails(calculated, 200000).netSalary, 37413000);
  assert.equal(applyPayrollSupplements(calculated, employee, month, record(policy), true), calculated);
  assert.equal(payrollSupplementReady(employee, month, calculated), true);
});

test('Applies separate insurance caps and an approved pause for only its month', () => {
  const policy = buildPayrollSupplementPolicy({ ...profile, insuranceBase: 100000000, insuranceRegion: '4', insurancePauseMonth: '2026-11' });
  const december = applyPayrollSupplements(base, employee, month, record(policy), true);
  assert.deepEqual([december.socialInsurance, december.healthInsurance, december.unemploymentInsurance, december.insuranceDeduction], [4048000, 759000, 740000, 5547000]);
  const november = applyPayrollSupplements({ ...base, workDays: 0 }, employee, '2026-11', record(policy), true);
  assert.equal(november.insuranceDeduction, 0);
  assert.equal(november.attendanceBonus, 0);
});

test('Checks the threshold for a single taxable payment and holds split payments for review', () => {
  assert.throws(() => buildPayrollSupplementPolicy({ ...profile, taxMethod: 'flat10' }), /một lần/);
  const flat = record(buildPayrollSupplementPolicy({ ...profile, taxMethod: 'flat10', payrollSinglePayment: true, insuranceEnabled: false, attendanceBonus: 0 }));
  const facts = { ...base, customerDebtCredit: 0, overtimePay: 0, deductionTotal: 0 };
  assert.equal(applyPayrollSupplements({ ...facts, grossSalary: 4999999 }, employee, month, flat, true).personalIncomeTax, 0);
  assert.equal(applyPayrollSupplements({ ...facts, grossSalary: 5000000 }, employee, month, flat, true).personalIncomeTax, 500000);
  assert.equal(applyPayrollSupplements({ ...facts, totalAdvance: 1 }, employee, month, flat, true).payrollSupplementReady, false);
  assert.throws(() => buildPayrollSupplementPolicy({ ...profile, taxMethod: 'exempt' }), /đủ điều kiện/);
});

test('Keeps older policies and fails closed for unconfirmed data', () => {
  const original = buildPayrollSupplementPolicy(profile);
  const future = buildPayrollSupplementPolicy({ ...profile, payrollEffectiveMonth: '2027-01', attendanceBonus: 600000 });
  const versions = record(original, future);
  assert.equal(applyPayrollSupplements(base, employee, month, versions, true).attendanceBonus, 320000);
  assert.equal(applyPayrollSupplements(base, employee, '2027-01', versions, true).attendanceBonus, 520000);
  assert.equal(applyPayrollSupplements(base, employee, '2026-06', versions, true), base);
  assert.equal(applyPayrollSupplements(base, employee, month, { ...versions, companyId: 'other' }, true).payrollSupplementReady, false);
  assert.equal(applyPayrollSupplements(base, employee, month, { ...versions, revision: 1 }, true).payrollSupplementReady, false);
  assert.equal(applyPayrollSupplements(base, employee, month, versions, false).payrollSupplementReady, false);
  assert.equal(payrollSupplementReady({ ...employee, payrollSupplementRevision: 3 }, month, applyPayrollSupplements(base, employee, month, versions, true)), false);
});
