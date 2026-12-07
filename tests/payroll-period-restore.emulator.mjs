import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocFromServer, getDocsFromServer, query, where } from 'firebase/firestore';
import { initializeApp, deleteApp } from '../functions/node_modules/firebase-admin/lib/app/index.js';
import { getFirestore } from '../functions/node_modules/firebase-admin/lib/firestore/index.js';
import restore from '../functions/payrollPeriodRestore.cjs';
import { createPayrollParentCommands } from './helpers/payroll-close-command-fixture.mjs';
import { applyPayrollAdjustmentsToSnapshots } from '../development/hd-manager/application/src/utils/payrollAdjustment.js';
import { buildPayrollDebtCarryoverId } from '../development/hd-manager/application/src/utils/payrollDebtCarryover.js';
import { buildPayrollPeriodId, buildPayrollSnapshotId } from '../development/hd-manager/application/src/utils/payrollPeriodLock.js';

if (!/^(?:127\.0\.0\.1|localhost):8185$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) {
  throw Error('Run this test against the loopback Firestore emulator on port 8185.');
}

test('adjust actual slips, restore the entire period atomically and read it back as an authenticated owner', async () => {
  const projectId = 'demo-payroll-restore-' + process.pid;
  const appId = 'restore-test';
  const companyId = 'qa-company';
  const appUserId = 'qa-owner';
  const owner = { id: appUserId, companyId, position: 'Chủ doanh nghiệp', name: 'Chủ QA', role: 'owner' };
  const claims = { companyId, appUserId, accountType: 'employee', role: 'owner', identityId: 'qa-identity' };
  const monthKey = '2026-06';
  const periodId = buildPayrollPeriodId(companyId, monthKey);
  const root = 'artifacts/' + appId + '/public/data/';
  const path = (name, id) => root + name + '/' + id;
  const periodDoc = path('payrollPeriods', periodId);
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8185, rules } });
  const app = initializeApp({ projectId }, projectId);
  const adminDb = getFirestore(app);
  const ownerDb = () => env.authenticatedContext('qa-owner-uid', claims).firestore();
  const snapshots = [
    { employeeId: 'worker-one', salaryDetails: { netSalary: 2200000, endingDebt: 0, workDays: 23 } },
    { employeeId: 'worker-two', salaryDetails: { netSalary: 0, endingDebt: 200000, workDays: 25 } },
  ].map(row => ({ ...row, id: buildPayrollSnapshotId(companyId, monthKey, row.employeeId), companyId, monthKey, periodId }));
  const carryIds = snapshots.map(({ employeeId }) => buildPayrollDebtCarryoverId(companyId, '2026-07', employeeId));
  const baseline = {
    id: periodId, companyId, monthKey, status: 'LOCKED', lockedAt: '2026-06-30T16:59:59Z',
    snapshotIds: snapshots.map(snapshot => snapshot.id), debtCarryoverIds: [carryIds[1]], debtTransferCount: 1,
    totals: { totalSalary: 2200000, totalEndingDebt: 200000, totalDays: 48 }, totalEndingDebt: 200000,
  };
  try {
    await adminDb.doc(path('companies', companyId)).set({ ownerId: appUserId });
    await adminDb.doc(path('employees', appUserId)).set(owner);
    await adminDb.doc(path('employees', 'qa-staff')).set({ companyId, role: 'employee', position: 'Tài xế' });
    await adminDb.doc(periodDoc).set(baseline);
    await Promise.all(snapshots.map(snapshot => adminDb.doc(path('payrollSnapshots', snapshot.id)).set(snapshot)));
    await adminDb.doc(path('payrollDebtCarryovers', carryIds[1])).set({
      id: carryIds[1], companyId, employeeId: snapshots[1].employeeId,
      sourcePeriodId: periodId, sourceSnapshotId: snapshots[1].id, sourceMonthKey: monthKey, targetMonthKey: '2026-07',
      isArchived: false, amount: 200000,
    });
    const adjust = createPayrollParentCommands({
      db: ownerDb(), appId, myCompanyId: companyId, appCurrentEmployee: owner, currentUser: owner,
      isVpsStagingMode: false, firebaseUser: { uid: 'qa-owner-uid' },
      canCurrentUserManagePayrollByRole: () => true, getFriendlyFirebaseErrorMessage: error => error.message,
      applyLocalCollectionWrite() {}, scheduleCollectionRefresh() {},
    }).handleAdjustLockedPayroll;
    const first = await adjust({ monthKey, snapshotId: snapshots[0].id, nextNetSalary: 2110000, nextEndingDebt: 15000,
      expectedAdjustmentId: '', reason: 'QA thử thêm khoản khấu trừ' });
    assert.equal(first.success, true, first.message);
    const second = await adjust({ monthKey, snapshotId: snapshots[1].id, nextNetSalary: 90000, nextEndingDebt: 0,
      expectedAdjustmentId: '', reason: 'QA thử đổi phiếu còn nợ' });
    assert.equal(second.success, true, second.message);

    const payload = { monthKey, expectedAdjustmentId: second.adjustment.id, requestId: randomUUID(), reason: 'QA khôi phục cuối tháng' };
    const invoke = (values = payload, actor = claims) => restore.restorePayrollPeriod({ db: adminDb, appId, claims: actor, payload: values });
    await assert.rejects(invoke(payload, { ...claims, role: 'owner', appUserId: 'qa-staff' }), /Chỉ chủ doanh nghiệp/);
    await assert.rejects(invoke({ ...payload, expectedAdjustmentId: first.adjustment.id }), /đã thay đổi/);
    const nextPeriod = adminDb.doc(path('payrollPeriods', buildPayrollPeriodId(companyId, '2026-08')));
    await nextPeriod.set({ companyId, monthKey: '2026-08', status: 'LOCKED' });
    await assert.rejects(invoke(), /Kỳ lương sau đã chốt/);
    await nextPeriod.delete();
    const paid = adminDb.doc(path('expenses', 'qa-paid-salary'));
    await paid.set({ companyId, payrollSnapshotId: snapshots[0].id, amount: 1000000 });
    await assert.rejects(invoke(), /đã ghi nhận chi trả/);
    await paid.delete();
    assert.equal((await adminDb.doc(periodDoc).get()).data().lastAdjustmentId, second.adjustment.id);

    const results = await Promise.all([invoke(), invoke()]);
    assert.deepEqual(results, [{ success: true, changedCount: 2 }, { success: true, changedCount: 2 }]);
    const read = ownerDb();
    const visiblePeriod = (await getDocFromServer(doc(read, periodDoc))).data();
    assert.deepEqual(visiblePeriod.totals, baseline.totals);
    assert.equal(visiblePeriod.adjustmentCount, 4);
    assert.equal(visiblePeriod.lockedAt, baseline.lockedAt);
    assert.equal(visiblePeriod.lastRestoration.employeeCount, 2);
    assert.deepEqual(visiblePeriod.debtCarryoverIds, [carryIds[1]]);
    assert.equal((await getDocFromServer(doc(read, path('payrollDebtCarryovers', carryIds[0])))).data().isArchived, true);
    assert.equal((await getDocFromServer(doc(read, path('payrollDebtCarryovers', carryIds[1])))).data().amount, 200000);
    const original = await Promise.all(snapshots.map(async row =>
      (await getDocFromServer(doc(read, path('payrollSnapshots', row.id)))).data()));
    assert.deepEqual(original, snapshots);
    const records = await getDocsFromServer(query(collection(read, root + 'payrollAdjustments'),
      where('companyId', '==', companyId), where('periodId', '==', periodId)));
    assert.equal(records.size, 4);
    assert.deepEqual(applyPayrollAdjustmentsToSnapshots(original, records.docs.map(row => row.data()))
      .map(row => row.effectiveSalaryDetails), snapshots.map(row => row.salaryDetails));
  } finally {
    await Promise.all([env.cleanup(), deleteApp(app)]);
  }
});
