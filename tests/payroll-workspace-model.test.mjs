import assert from 'node:assert/strict';
import {
  buildPayrollCsv, getPayrollCarryoverRows, getPayrollEmployeeState, getPayrollMonthRange, shiftPayrollMonth,
  summarizePayrollWorkspace
} from '../src/features/payroll/payrollWorkspaceModel.js';

assert.deepEqual(getPayrollMonthRange('2026-09'), {
  label: 'Tháng 9, 2026', firstLabel: '01/09/2026', lastLabel: '30/09/2026'
});
assert.equal(shiftPayrollMonth('2026-12', 1), '2027-01');
assert.equal(shiftPayrollMonth('2026-01', -1), '2025-12');

const rows = [
  { emp: { id: 'a' }, details: { workDays: 22, baseSalaryCalc: 7_000_000, supportSalary: 500_000, responsibilitySalary: 100_000, totalBonus: 200_000, evaluationBonus: 100_000, totalPenalty: 50_000, netSalary: 7_850_000, endingDebt: 0 } },
  { emp: { id: 'b' }, details: { workDays: 20, baseSalaryCalc: 5_000_000, totalAdvance: 7_000_000, netSalary: 0, endingDebt: 2_000_000 } },
  { emp: { id: 'c' }, details: { workDays: 0, netSalary: 0, endingDebt: 0 }, snapshotNeedsReview: true }
];
const summary = summarizePayrollWorkspace(rows);
assert.equal(summary.employeeCount, 3);
assert.equal(summary.workDays, 42);
assert.equal(summary.baseSalary, 12_000_000);
assert.equal(summary.allowances, 600_000);
assert.equal(summary.bonus, 300_000);
assert.equal(summary.penalty, 50_000);
assert.equal(summary.totalAdvance, 7_000_000);
assert.equal(summarizePayrollWorkspace([]).totalDeductions, 0);
assert.equal(summarizePayrollWorkspace([
  { details: { deductionTotal: 59_815_700, totalAdvance: 0, netSalary: 0 } },
  { details: { deductionTotal: '250000', totalAdvance: 100_000, openingDebtApplied: 150_000 } },
  { details: {} }
]).totalDeductions, 60_065_700, 'Use full deductions without counting advances or opening debt twice');
assert.equal(summarizePayrollWorkspace([]).totalAdvance, 0);
assert.equal(summarizePayrollWorkspace([
  ...rows,
  { emp: { id: 'd' }, details: { totalAdvance: '1250000', openingDebt: 500_000, endingDebt: 250_000 } }
]).totalAdvance, 8_250_000);
assert.equal(summary.payable, rows.reduce((sum, row) => sum + row.details.netSalary, 0));
assert.equal(summary.carryForward, 2_000_000);
assert.deepEqual([summary.readyCount, summary.carryCount, summary.reviewCount], [1, 1, 1]);
assert.equal(getPayrollEmployeeState(rows[1]), 'carry');
assert.equal(getPayrollEmployeeState(rows[2]), 'review');

const recorded = { emp: { name: '=1+1', position: 'Tài xế, kho' }, details: {
  workDays: 1, grossSalary: 200000, deductionTotal: 37500, netSalary: 162500, endingDebt: 0,
  insuranceDeduction: 12500, personalIncomeTax: 0, totalAdvance: 25000, customerDebtBalance: 0, customerDebtCredit: 10000
} };
const recordedSummary = summarizePayrollWorkspace([recorded]);
assert.deepEqual([recordedSummary.grossIncome, recordedSummary.totalDeductions, recordedSummary.payable, recordedSummary.debtCredits], [200000, 37500, 162500, 10000]);
assert.deepEqual([recordedSummary.insurance, recordedSummary.tax, recordedSummary.insuranceRecorded, recordedSummary.taxRecorded], [12500, 0, true, true]);
assert.equal(summary.taxRecorded, false);
const csv = buildPayrollCsv([recorded], '2026-12', true);
assert.ok(csv.startsWith('\uFEFF'));
assert.match(csv, /^"2026-12","Đã chốt","'=1\+1","Tài xế, kho",1,200000,37500,162500,0,0,10000,,12500,0$/m);

const preview = getPayrollCarryoverRows({ rows, companyId: 'company-a', monthKey: '2026-09' });
assert.equal(preview.length, 1);
assert.equal(preview[0].amount, 2_000_000);
assert.equal(preview[0].targetMonthKey, '2026-10');
assert.equal(preview[0].status, 'pending_close');

const persisted = getPayrollCarryoverRows({
  rows, companyId: 'company-a', monthKey: '2026-09', isLocked: true,
  employees: [{ id: 'b', companyId: 'company-a', name: 'Nhân viên B' }],
  carryovers: [
    { id: 'a', employeeId: 'b', companyId: 'company-a', sourceMonthKey: '2026-09', targetMonthKey: '2026-10', amount: 2_000_000, status: 'carried_over' },
    { id: 'other', employeeId: 'b', companyId: 'company-b', sourceMonthKey: '2026-09', targetMonthKey: '2026-10', amount: 3_000_000 }
  ]
});
assert.equal(persisted.length, 1);
assert.equal(persisted[0].employeeName, 'Nhân viên B');
assert.equal(persisted[0].status, 'open');

console.log('Payroll workspace model PASS');
