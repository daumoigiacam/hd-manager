import test from 'node:test';
import assert from 'node:assert/strict';
import {
  employeeCommitments, estimateAttendanceBonus, estimateEmployeeDeductions, licenseExpiryLabel, normalizeEmployeeProfileDetails, profileSalary, profileShiftMinutes,
} from '../development/hd-manager/application/src/features/employees/employeeProfileDetails.js';

test('handles overnight shifts and license expiry boundaries', () => {
  assert.equal(profileShiftMinutes('22:00', '06:00'), 480);
  assert.equal(profileShiftMinutes('02:00', '11:00'), 540);
  assert.equal(licenseExpiryLabel('2026-12-20', '2026-12-05'), 'Giấy phép còn 15 ngày');
  assert.equal(licenseExpiryLabel('2026-12-04', '2026-12-05'), 'Giấy phép đã hết hạn');
  assert.equal(licenseExpiryLabel('2027-02-01', '2026-12-05'), '');
  assert.equal(licenseExpiryLabel('2027-02-30', '2026-12-05'), '');
});

test('fills the driver template and preserves individual choices, custom rows, and existing dates', () => {
  const defaults = employeeCommitments([], true);
  assert.equal(defaults.filter(row => row.enabled).length, 6);
  assert.deepEqual(defaults.filter(row => row.duration !== '').map(row => [row.duration, row.unit]), [[24, 'hours']]);
  const revised = normalizeEmployeeProfileDetails({ commitmentReviewPending: true, commitments: [
    { id: 'cash', title: 'Nộp tiền hàng thu hộ', enabled: false, duration: 36, unit: 'hours' },
    { id: 'custom', title: 'Bàn giao phiếu giao', enabled: true, signedAt: '2026-12-01' },
  ] });
  const restored = employeeCommitments(revised.commitments, true);
  assert.equal(restored.length, 7);
  assert.equal(restored.find(row => row.id === 'cash').enabled, false);
  assert.equal(restored.find(row => row.id === 'cash').duration, 36);
  assert.equal(restored.find(row => row.id === 'custom').signedAt, '2026-12-01');
  assert.equal(revised.commitmentReviewPending, true);
  const full = Array.from({ length: 24 }, (_, index) => ({ id: String(index), title: `Cam kết ${index}` }));
  assert.equal(employeeCommitments(full, true).length, 24);
});

test('keeps employment fields and caps the estimated attendance reduction at the monthly bonus', () => {
  const draft = normalizeEmployeeProfileDetails({
    citizenId: '0123 4567 8901', attendanceBonus: '500000',
    bonusReductions: [{ minutes: 30, amount: 50000 }, { minutes: 60, amount: 150000 }],
  });
  assert.equal(draft.citizenId, '012345678901');
  assert.equal(estimateAttendanceBonus(draft, [29, 30, 75]), 300000);
  assert.equal(estimateAttendanceBonus(draft, [75, 75, 75, 75]), 0);
});

test('uses periods and active dependents when estimating deductions', () => {
  const salary = profileSalary({ startDate: '2026-05-21', basicSalary: 10000000, supportSalary: 500000,
    responsibilitySalary: 1000000, experienceSalary: 50000, experienceSalaryPeriod: 'months' }, '2026-12-05');
  assert.equal(salary.total, 11800000);
  const estimate = estimateEmployeeDeductions(normalizeEmployeeProfileDetails({ insuranceEnabled: true,
    dependents: [{ name: 'Active', from: '2026-11-01' }, { name: 'Expired', to: '2026-11-30' }] }), salary.total, '2026-12');
  assert.equal(estimate.employeeTotal, 1239000);
  assert.equal(estimate.companyTotal, 2537000);
  assert.equal(estimate.dependentCount, 1);
  assert.equal(estimate.tax, 0);
  const flat = normalizeEmployeeProfileDetails({ taxMethod: 'flat10' });
  assert.equal(estimateEmployeeDeductions(flat, 4999999, '2026-12').tax, 0);
  assert.equal(estimateEmployeeDeductions(flat, 5000000, '2026-12').tax, 500000);
});
