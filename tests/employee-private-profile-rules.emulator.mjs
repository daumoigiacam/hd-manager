import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, getDocs, query, where, setDoc, runTransaction } from 'firebase/firestore';
import { normalizeEmployeeProfileDetails } from '../development/hd-manager/application/src/features/employees/employeeProfileDetails.js';
import { buildPayrollSupplementPolicy } from '../development/hd-manager/application/src/utils/payrollSupplements.js';

const endpoint = new URL(`http://${process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8288'}`);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname));
const projectId = `demo-employee-private-${process.pid}`;
const appId = 'employee-private-test';
const env = await initializeTestEnvironment({
  projectId,
  firestore: { host: endpoint.hostname, port: Number(endpoint.port), rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
});
const directory = `artifacts/${appId}/public/data`;
const secure = `artifacts/${appId}/employeePrivateProfiles`;
const payroll = `artifacts/${appId}/employeePayrollInputs`;
const actor = (id, companyId, role = 'employee', accountType = 'employee') => env.authenticatedContext(id, {
  identityId: id + '-identity', companyId, accountType, appUserId: id, role,
}).firestore();
const owner = actor('owner-a', 'a', 'owner');
const hr = actor('hr-a', 'a');
const staff = actor('staff-a', 'a');
const otherOwner = actor('owner-b', 'b', 'owner');
const customer = actor('customer-a', 'a', 'owner', 'customer');
const target = 'staff-a';
const record = {
  companyId: 'a',
  employeeId: target,
  revision: 1,
  details: normalizeEmployeeProfileDetails({ address: 'Địa chỉ mẫu', citizenId: '012345678901' }),
  attachments: [],
};
try {
  await env.withSecurityRulesDisabled(async context => {
    const seed = context.firestore();
    await setDoc(doc(seed, directory, 'companies', 'a'), {
      name: 'Công ty thử A',
      employeeRolePermissions: { 'hr-a': { employees: true } },
      employeeRolePermissionActions: { 'hr-a': { employees: {
        edit_employee: true, manage_employee_documents: true, edit_employee_shift_policy: false,
        edit_employee_late_penalty_policy: false, edit_employee_salary_policy: false,
      } } },
    });
    await setDoc(doc(seed, directory, 'companies', 'b'), { name: 'Công ty thử B' });
    for (const [id, companyId, position] of [
      ['owner-a', 'a', 'Chủ doanh nghiệp'], ['owner-b', 'b', 'Chủ doanh nghiệp'],
      ['hr-a', 'a', 'Kế toán & nhân sự'], [target, 'a', 'Tài xế'],
    ]) await setDoc(doc(seed, directory, 'employees', id), { name: id, companyId, position });
  });
  assert.equal((await assertSucceeds(getDocFromServer(doc(owner, secure, target)))).exists(), false);
  await assertSucceeds(setDoc(doc(hr, secure, target), record));
  assert.equal((await assertSucceeds(getDocFromServer(doc(hr, secure, target)))).data().details.citizenId, record.details.citizenId);
  for (const denied of [staff, otherOwner, customer]) {
    await assertFails(getDocFromServer(doc(denied, secure, target)));
    await assertFails(setDoc(doc(denied, secure, target), { ...record, revision: 2 }));
  }
  await assertFails(getDocs(collection(owner, secure)));
  await assertFails(setDoc(doc(hr, secure, target), { ...record, revision: 2, details: { ...record.details, insuranceBase: 9000000 } }));
  await assertFails(setDoc(doc(hr, secure, target), { ...record, revision: 2, details: { ...record.details, leaveDays: 16 } }));
  await assertFails(setDoc(doc(hr, secure, target), { ...record, revision: 2, details: { ...record.details, attendanceBonus: 500000 } }));
  await assertFails(setDoc(doc(owner, secure, target), { ...record, revision: 4 }));
  await assertSucceeds(runTransaction(owner, async transaction => {
    const ref = doc(owner, secure, target);
    const employee = doc(owner, directory, 'employees', target);
    assert.equal((await transaction.get(employee)).data().companyId, 'a');
    const previous = (await transaction.get(ref)).data();
    transaction.set(ref, { ...previous, revision: 2, details: { ...previous.details, insuranceBase: 11800000,
      commitmentSignedAt: '2026-12-01', commitmentReviewPending: true,
      commitments: [{ id: 'cash', title: 'Nộp tiền hàng thu hộ', enabled: false, duration: 24, unit: 'hours' }],
    } });
    transaction.set(employee, { name: 'Tên mới' }, { merge: true });
  }));
  const publicDoc = (await assertSucceeds(getDocFromServer(doc(staff, directory, 'employees', target)))).data();
  assert.equal(publicDoc.name, 'Tên mới');
  assert.equal(publicDoc.citizenId, undefined);
  const stored = (await assertSucceeds(getDocFromServer(doc(owner, secure, target)))).data().details;
  assert.equal(stored.insuranceBase, 11800000);
  assert.equal(stored.commitments[0].enabled, false);
  assert.equal(stored.commitments[0].unit, 'hours');
  assert.equal(stored.commitmentReviewPending, true);
  const details = normalizeEmployeeProfileDetails({ ...stored, insuranceEnabled: true, insuranceRegion: '2',
    payrollEffectiveMonth: '2026-12', attendanceBonus: 500000,
    dependents: [{ from: '2026-12-01', name: 'Thông tin người phụ thuộc' }] });
  const inputs = { employeeId: target, companyId: 'a', revision: 1, profileRevision: 3, startMonth: '2026-12', versions: [buildPayrollSupplementPolicy(details)] };
  const marker = { payrollSupplementStartMonth: inputs.startMonth, payrollSupplementRevision: inputs.revision };
  await assertFails(setDoc(doc(owner, payroll, target), inputs));
  await assertFails(setDoc(doc(owner, directory, 'employees', target), marker, { merge: true }));
  await assertSucceeds(runTransaction(owner, async transaction => {
    transaction.set(doc(owner, secure, target), { ...record, revision: 3, details });
    transaction.set(doc(owner, payroll, target), inputs);
    transaction.set(doc(owner, directory, 'employees', target), marker, { merge: true });
  }));
  const ownInput = (await assertSucceeds(getDocFromServer(doc(staff, payroll, target)))).data();
  assert.doesNotMatch(JSON.stringify(ownInput), /Thông tin người phụ thuộc|012345678901/);
  await assertSucceeds(getDocs(query(collection(owner, payroll), where('companyId', '==', 'a'))));
  await assertFails(getDocFromServer(doc(otherOwner, payroll, target)));
  await assertFails(getDocs(query(collection(staff, payroll), where('companyId', '==', 'a'))));
  await assertFails(setDoc(doc(hr, payroll, target), { ...inputs, revision: 2 }));
  console.log('Private personnel fields enforce role, tenant boundaries, policy permissions and revision checks.');
} finally {
  await env.cleanup();
}
