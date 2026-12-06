import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { commitPayrollCustomerDebtSelection } from '../development/hd-manager/application/src/utils/payrollCloseTransaction.js';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';

const projectId = process.env.HD_PAYROLL_RULES_TEST_PROJECT_ID || `demo-payroll-rules-${process.pid}`;
if(!/^(?:hd-manager-payroll-rules-test(?:-[0-9]+)?|demo-payroll-rules-[0-9]+)$/.test(projectId))throw Error('Dedicated payroll Rules test project required');
if(!/^(?:127\.0\.0\.1|localhost):8185$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('Payroll Rules require loopback 8185');
const appId = 'test-app';
const companyId = 'company-01';
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

const pathFor = (targetAppId, collectionName, id) => (
  `artifacts/${targetAppId}/public/data/${collectionName}/${id}`
);

const buildLockDocuments = ({
  targetAppId = appId,
  targetCompanyId = companyId,
  monthKey = '2026-07',
  employeeId = 'employee-01',
  endingDebt = 2_000_000
} = {}) => {
  const periodId = `payroll_${targetCompanyId}_${monthKey}`;
  const snapshotId = `${periodId}_${employeeId}`;
  const targetMonth = monthKey === '2026-12'
    ? `${Number(monthKey.slice(0, 4)) + 1}-01`
    : `${monthKey.slice(0, 5)}${`${Number(monthKey.slice(5)) + 1}`.padStart(2, '0')}`;
  const carryoverId = `payroll_debt_${targetCompanyId}_${targetMonth}_${employeeId}`;
  const lockedAt = `${monthKey}-31T16:59:59.000Z`;
  const salaryDetails = {
    netSalary: 0,
    endingDebt,
    grossSalary: 10_000_000,
    deductionTotal: 12_000_000
  };
  const snapshot = {
    id: snapshotId,
    companyId: targetCompanyId,
    periodId,
    monthKey,
    employeeId,
    status: 'LOCKED',
    schemaVersion: 2,
    formulaVersion: 'HD_PAYROLL_FORMULA_V1',
    policyVersion: 'v1',
    policySnapshot: {
      version: 'v1',
      formulaVersion: 'HD_PAYROLL_FORMULA_V1',
      values: { basicSalary: 12_000_000 }
    },
    employee: { id: employeeId, name: 'Nguyen Van A' },
    salaryDetails,
    calculationSnapshot: {
      inputs: { monthKey },
      additions: { grossSalary: 10_000_000 },
      deductions: { deductionTotal: 12_000_000 },
      results: { grossSalary: 10_000_000, netSalary: 0, endingDebt }
    },
    lockedAt,
    isArchived: false
  };
  const period = {
    id: periodId,
    companyId: targetCompanyId,
    monthKey,
    status: 'LOCKED',
    lockedAt,
    closedAtServer: serverTimestamp(),
    employeeCount: 1,
    snapshotIds: [snapshotId],
    debtCarryoverIds: endingDebt > 0 ? [carryoverId] : [],
    debtTransferCount: endingDebt > 0 ? 1 : 0,
    totals: { totalSalary: 0, totalEndingDebt: endingDebt },
    totalEndingDebt: endingDebt,
    isArchived: false
  };
  const carryover = endingDebt > 0
    ? {
        id: carryoverId,
        companyId: targetCompanyId,
        employeeId,
        sourcePeriodId: periodId,
        sourceSnapshotId: snapshotId,
        sourceMonthKey: monthKey,
        targetMonthKey: targetMonth,
        amount: endingDebt,
        status: 'carried_over',
        transferredAt: lockedAt,
        isArchived: false
      }
    : null;
  const lockLog = {
    id: `payroll_period_lock_${periodId}`,
    companyId: targetCompanyId,
    type: 'payroll_period_lock',
    action: 'payroll_period_locked',
    periodId,
    monthKey,
    amount: endingDebt,
    createdAt: lockedAt,
    isArchived: false
  };
  const carryLog = carryover
    ? {
        id: `payroll_rollover_${carryoverId}`,
        carryoverId,
        companyId: targetCompanyId,
        type: 'payroll_debt_rollover',
        action: 'payroll_period_locked',
        sourcePeriodId: periodId,
        sourceSnapshotId: snapshotId,
        sourceMonthKey: monthKey,
        targetMonthKey: targetMonth,
        amount: endingDebt,
        createdAt: lockedAt,
        isArchived: false
      }
    : null;
  return {
    targetAppId,
    periodId,
    snapshotId,
    carryoverId,
    period,
    snapshot,
    carryover,
    lockLog,
    carryLog
  };
};

const writeAtomicLock = async (database, documents) => {
  const batch = writeBatch(database);
  batch.set(doc(database, pathFor(documents.targetAppId, 'payrollPeriods', documents.periodId)), documents.period);
  batch.set(doc(database, pathFor(documents.targetAppId, 'payrollSnapshots', documents.snapshotId)), documents.snapshot);
  if (documents.carryover) {
    batch.set(doc(database, pathFor(documents.targetAppId, 'payrollDebtCarryovers', documents.carryoverId)), documents.carryover);
    batch.set(doc(database, pathFor(documents.targetAppId, 'activityLogs', documents.carryLog.id)), documents.carryLog);
  }
  batch.set(doc(database, pathFor(documents.targetAppId, 'activityLogs', documents.lockLog.id)), documents.lockLog);
  return batch.commit();
};

const testEnvironment = await initializeTestEnvironment({
  projectId,
  firestore: { rules }
});

let passed = 0;
const test = async (name, callback) => {
  await callback();
  passed += 1;
  console.log(`PASS ${name}`);
};

try {
  await testEnvironment.withSecurityRulesDisabled(async context => {
    const database = context.firestore();
    await setDoc(doc(database, pathFor(appId, 'employees', 'owner-01')), {
      id: 'owner-01', companyId, position: 'Chủ doanh nghiệp', role: 'super_admin'
    });
    await setDoc(doc(database, pathFor(appId, 'employees', 'accountant-01')), {
      id: 'accountant-01', companyId, position: 'Kế toán & nhân sự', role: 'employee'
    });
    await setDoc(doc(database, pathFor(appId, 'employees', 'employee-01')), {
      id: 'employee-01', companyId, position: 'Sản xuất', role: 'employee'
    });
  });

  const ownerDb = testEnvironment.authenticatedContext('firebase-owner', {
    companyId,
    identityId: 'identity-owner-01',
    appUserId: 'owner-01',
    accountType: 'employee',
    role: 'super_admin'
  }).firestore();
  const accountantDb = testEnvironment.authenticatedContext('firebase-accountant', {
    companyId,
    identityId: 'identity-accountant-01',
    appUserId: 'accountant-01',
    accountType: 'employee',
    role: 'employee'
  }).firestore();
  const employeeDb = testEnvironment.authenticatedContext('firebase-employee', {
    companyId,
    identityId: 'identity-employee-01',
    appUserId: 'employee-01',
    accountType: 'employee',
    role: 'employee'
  }).firestore();
  const otherCompanyDb = testEnvironment.authenticatedContext('firebase-other-company', {
    companyId: 'company-02',
    identityId: 'identity-other-owner',
    appUserId: 'other-owner',
    accountType: 'employee',
    role: 'super_admin'
  }).firestore();
  const anonymousDb = testEnvironment.authenticatedContext('firebase-anonymous', {}).firestore();
  const lock = buildLockDocuments();

  await test('customer debt selection is saved atomically by a manager only in an open period of their company', async () => {
    const monthKey='2026-12';
    const employeeRef=database=>doc(database,pathFor(appId,'employees','employee-01'));
    const input={appId,doc,runTransaction,companyId,employeeId:'employee-01',monthKey,customerIds:['one','two'],expectedRevision:0};
    await assertFails(commitPayrollCustomerDebtSelection({...input,db:employeeDb}));
    await assertFails(commitPayrollCustomerDebtSelection({...input,db:otherCompanyDb}));
    const result=await assertSucceeds(commitPayrollCustomerDebtSelection({...input,db:accountantDb}));
    assert.deepEqual(result.months[monthKey],{revision:1,customerIds:['one','two']});
    assert.deepEqual((await getDoc(employeeRef(ownerDb))).data().payrollCustomerDebtSelection,result);
    await assert.rejects(commitPayrollCustomerDebtSelection({...input,db:ownerDb}),/Danh sách đã được cập nhật/);
    await assertFails(updateDoc(employeeRef(ownerDb),{payrollCustomerDebtSelection:{...result,revision:2,months:{
      ...result.months,[monthKey]:{revision:2,customerIds:[]},'2026-11':{revision:2,customerIds:[]}
    }}}));
    await testEnvironment.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),pathFor(appId,'payrollPeriods',`payroll_${companyId}_${monthKey}`)),{id:`payroll_${companyId}_${monthKey}`,companyId,monthKey,status:'LOCKED'}));
    await assert.rejects(commitPayrollCustomerDebtSelection({...input,expectedRevision:1,db:ownerDb}),/Kỳ lương đã chốt/);
    await assertFails(updateDoc(employeeRef(ownerDb),{payrollCustomerDebtSelection:{...result,revision:2,months:{[monthKey]:{revision:2,customerIds:[]}}}}));
    await testEnvironment.withSecurityRulesDisabled(async context=>deleteDoc(doc(context.firestore(),pathFor(appId,'payrollPeriods',`payroll_${companyId}_${monthKey}`))));
  });

  await test('linked salary financial vouchers cannot be forged, changed or deleted directly, even by an owner', async () => {
    const financialRef = doc(ownerDb, pathFor(appId, 'expenses', 'server-salary-voucher'));
    const voucher = {companyId, sourceType:'payroll_settlement', amount:1000, payrollSnapshotId:'source-salary', payrollPaymentId:'server-command', payrollSettlement:{expenseId:'server-salary-voucher'}};
    await assertFails(setDoc(financialRef, voucher));
    await assertFails(setDoc(doc(employeeDb, pathFor(appId, 'expenses', 'forged-salary-link')), {...voucher, sourceType:'manual_accounting_expense'}));
    await testEnvironment.withSecurityRulesDisabled(context => setDoc(doc(context.firestore(), pathFor(appId, 'expenses', 'server-salary-voucher')), voucher));
    await assertSucceeds(getDoc(financialRef));
    await assertFails(getDoc(doc(otherCompanyDb, pathFor(appId, 'expenses', 'server-salary-voucher'))));
    await assertFails(updateDoc(financialRef, {amount:1}));
    await assertFails(updateDoc(financialRef, {sourceType:'manual_accounting_expense', payrollSettlement:null}));
    await assertFails(deleteDoc(financialRef));
  });

  await test('customer debt payment intents remain server-owned alongside salary voucher guards', async () => {
    for (const collectionName of ['customer_payment_intents', 'customer_payment_intent_lookup', 'customer_payment_intent_transactions']) {
      const record = {companyId, customerId:'customer-01', amount:1000};
      const ref = doc(ownerDb, pathFor(appId, collectionName, 'server-managed-payment'));
      await assertFails(setDoc(ref, record));
      await testEnvironment.withSecurityRulesDisabled(context => setDoc(
        doc(context.firestore(), pathFor(appId, collectionName, 'server-managed-payment')), record
      ));
      await assertFails(updateDoc(ref, {amount:2000}));
      await assertFails(deleteDoc(ref));
    }
  });

  await test('ordinary existing expense documents keep their original write contract', async () => {
    const ordinaryRef=doc(ownerDb,pathFor(appId,'expenses','ordinary-expense-compatibility'));
    await assertSucceeds(setDoc(ordinaryRef,{companyId,sourceType:'manual_accounting_expense',amount:1000}));
    await assertSucceeds(updateDoc(ordinaryRef,{amount:1100}));
    await assertFails(updateDoc(ordinaryRef,{payrollSnapshotId:'forged-source'}));
    await assertSucceeds(deleteDoc(ordinaryRef));
  });

  await test('normal authenticated application data remains readable and writable', async () => {
    const customerRef = doc(ownerDb, pathFor(appId, 'customers', 'rules-smoke-customer'));
    await assertSucceeds(setDoc(customerRef, {
      id: 'rules-smoke-customer', companyId, name: 'Rules smoke test'
    }));
    const savedCustomer = await assertSucceeds(getDoc(customerRef));
    assert.equal(savedCustomer.data().name, 'Rules smoke test');
    await assertSucceeds(deleteDoc(customerRef));
  });

  await test('debt collection can create a company-scoped payment', async () => {
    const paymentRef = doc(ownerDb, pathFor(appId, 'payments', 'rules-smoke-payment'));
    await assertSucceeds(setDoc(paymentRef, {
      id: 'rules-smoke-payment',
      companyId,
      customerId: 'customer-01',
      amount: 1_678_200,
      sourceType: 'debt_order_payment',
      isArchived: false
    }, { merge: true }));
    await assertSucceeds(deleteDoc(paymentRef));
  });

  await test('debt collection cannot write a payment into another company', async () => {
    await assertFails(setDoc(doc(otherCompanyDb, pathFor(appId, 'payments', 'cross-company-payment')), {
      id: 'cross-company-payment',
      companyId,
      customerId: 'customer-01',
      amount: 1_000,
      sourceType: 'debt_order_payment',
      isArchived: false
    }, { merge: true }));
  });

  await test('anonymous sessions cannot read protected payroll history', async () => {
    await assertFails(getDoc(doc(anonymousDb, pathFor(appId, 'payrollSnapshots', lock.snapshotId))));
  });

  await test('regular employees cannot create a locked payroll period', async () => {
    await assertFails(writeAtomicLock(employeeDb, lock));
  });

  await test('an owner can close an overdue period with server-confirmed close time', async () => {
    await assertSucceeds(writeAtomicLock(ownerDb, lock));
    await assertFails(writeAtomicLock(ownerDb, buildLockDocuments({monthKey: '2099-01'})));
    const savedSnapshot = await assertSucceeds(getDoc(doc(ownerDb, pathFor(appId, 'payrollSnapshots', lock.snapshotId))));
    assert.equal(savedSnapshot.data().salaryDetails.endingDebt, 2_000_000);
  });

  await test('company-scoped payroll history queries are allowed for a payroll manager', async () => {
    const snapshots = await assertSucceeds(getDocs(query(
      collection(ownerDb, `artifacts/${appId}/public/data/payrollSnapshots`),
      where('companyId', '==', companyId),
      where('periodId', '==', lock.periodId)
    )));
    assert.equal(snapshots.size, 1);
  });

  await test('an accountant can read an existing company payroll period', async () => {
    const accountantLock = buildLockDocuments({ monthKey: '2026-06', employeeId: 'employee-02', endingDebt: 0 });
    await testEnvironment.withSecurityRulesDisabled(async context => {
      await writeAtomicLock(context.firestore(), accountantLock);
    });
    const period = await assertSucceeds(getDoc(doc(accountantDb, pathFor(appId, 'payrollPeriods', accountantLock.periodId))));
    assert.equal(period.data().companyId, companyId);
  });

  const autoLockPlanId = `payroll_auto_lock_${companyId}_2026-08`;
  const stagedSnapshotId = `${autoLockPlanId}_employee-01`;
  const stagedSnapshot = {
    ...buildLockDocuments({ monthKey: '2026-08', endingDebt: 0 }).snapshot,
    id: stagedSnapshotId,
    snapshotId: `payroll_${companyId}_2026-08_employee-01`,
    planId: autoLockPlanId,
    preparedAt: '2026-08-08T09:00:00.000Z'
  };
  const autoLockPlan = {
    id: autoLockPlanId,
    companyId,
    monthKey: '2026-08',
    periodId: `payroll_${companyId}_2026-08`,
    status: 'READY',
    rulesVersion: 'PAYROLL_FREEZE_RULES_V2',
    autoLockAt: '2026-08-31T23:59:59+07:00',
    closingSchedule: {
      mode: 'MONTH_END',
      timeZone: 'Asia/Ho_Chi_Minh',
      time: '23:59:59',
      source: 'SYSTEM_MONTH_END'
    },
    stagedSnapshotIds: [stagedSnapshotId],
    expectedEmployeeIds: ['employee-01'],
    snapshotCount: 1,
    isArchived: false
  };

  await test('a payroll manager can still write a complete legacy READY staging plan', async () => {
    const batch = writeBatch(ownerDb);
    batch.set(doc(ownerDb, pathFor(appId, 'payrollAutoLockPlans', autoLockPlanId)), autoLockPlan);
    batch.set(doc(ownerDb, pathFor(appId, 'payrollAutoLockPlanSnapshots', stagedSnapshotId)), stagedSnapshot);
    await assertSucceeds(batch.commit());
  });

  const openPlanId = `payroll_auto_lock_${companyId}_2026-09`;
  const openStagedSnapshotId = `${openPlanId}_employee-01`;
  const openPlan = {
    ...autoLockPlan,
    id: openPlanId,
    monthKey: '2026-09',
    periodId: `payroll_${companyId}_2026-09`,
    status: 'OPEN',
    autoLockAt: '2026-09-30T23:59:59+07:00',
    period: {
      id: `payroll_${companyId}_2026-09`,
      companyId,
      monthKey: '2026-09',
      status: 'OPEN',
      employeeCount: 1,
      snapshotIds: [`payroll_${companyId}_2026-09_employee-01`]
    },
    stagedSnapshotIds: [openStagedSnapshotId]
  };
  const incompleteOpenStaging = {
    id: openStagedSnapshotId,
    snapshotId: `payroll_${companyId}_2026-09_employee-01`,
    planId: openPlanId,
    companyId,
    employeeId: 'employee-01',
    periodId: openPlan.periodId,
    monthKey: openPlan.monthKey,
    status: 'STAGED',
    preparedAt: '2026-09-01T09:00:00.000Z',
    salaryDetails: { netSalary: 0 },
    isArchived: false
  };

  await test('OPEN staging may be incomplete without becoming an official snapshot', async () => {
    const batch = writeBatch(ownerDb);
    batch.set(doc(ownerDb, pathFor(appId, 'payrollAutoLockPlans', openPlanId)), openPlan);
    batch.set(doc(ownerDb, pathFor(appId, 'payrollAutoLockPlanSnapshots', openStagedSnapshotId)), incompleteOpenStaging);
    await assertSucceeds(batch.commit());
    const officialSnapshot = await assertSucceeds(getDoc(doc(ownerDb, pathFor(appId, 'payrollSnapshots', incompleteOpenStaging.snapshotId))));
    assert.equal(officialSnapshot.exists(), false);
  });

  await test('OPEN staging cannot pretend to be an official locked snapshot', async () => {
    const stagedRef = doc(ownerDb, pathFor(appId, 'payrollAutoLockPlanSnapshots', openStagedSnapshotId));
    await assertFails(setDoc(stagedRef, {
      ...incompleteOpenStaging,
      status: 'LOCKED',
      lockedAt: '2026-09-30T16:59:59.000Z'
    }));
  });

  await test('a client cannot promote or delete an auto-lock plan', async () => {
    const planRef = doc(ownerDb, pathFor(appId, 'payrollAutoLockPlans', openPlanId));
    await assertFails(updateDoc(planRef, { status: 'CLOSING' }));
    await assertFails(updateDoc(planRef, { status: 'READY_FOR_LOCK', readyForLockDigest: 'client-forged' }));
    await assertFails(deleteDoc(planRef));
  });

  await test('locked snapshots cannot be updated or deleted by an owner', async () => {
    const snapshotRef = doc(ownerDb, pathFor(appId, 'payrollSnapshots', lock.snapshotId));
    await assertFails(updateDoc(snapshotRef, { 'salaryDetails.netSalary': 99_000_000 }));
    await assertFails(deleteDoc(snapshotRef));
  });

  await test('locked periods cannot be directly unlocked or recalculated', async () => {
    const periodRef = doc(ownerDb, pathFor(appId, 'payrollPeriods', lock.periodId));
    await assertFails(updateDoc(periodRef, { status: 'DRAFT', totals: { totalSalary: 99_000_000 } }));
  });

  await test('final carry-forward cannot be directly edited', async () => {
    const carryRef = doc(ownerDb, pathFor(appId, 'payrollDebtCarryovers', lock.carryoverId));
    await assertFails(updateDoc(carryRef, { amount: 8_000_000 }));
  });

  await test('an adjustment without its linked period update is rejected', async () => {
    const adjustmentId = `payroll_adjustment_${lock.snapshotId}_1`;
    await assertFails(setDoc(doc(ownerDb, pathFor(appId, 'payrollAdjustments', adjustmentId)), {
      id: adjustmentId,
      companyId,
      periodId: lock.periodId,
      monthKey: lock.period.monthKey,
      snapshotId: lock.snapshotId,
      employeeId: lock.snapshot.employeeId,
      sequence: 1,
      status: 'ADJUSTED',
      reason: 'Invalid direct adjustment',
      beforeSalaryDetails: lock.snapshot.salaryDetails,
      afterSalaryDetails: { ...lock.snapshot.salaryDetails, netSalary: 500_000, endingDebt: 1_000_000 },
      differences: { netSalary: 500_000, endingDebt: -1_000_000 },
      previousAdjustmentId: '',
      isArchived: false
    }));
  });

  const adjustmentId = `payroll_adjustment_${lock.snapshotId}_2`;
  const adjustedAt = '2026-08-02T02:00:00.000Z';
  const savedLockedPeriod = (await getDoc(doc(ownerDb, pathFor(appId, 'payrollPeriods', lock.periodId)))).data();
  const adjustment = {
    id: adjustmentId,
    companyId,
    periodId: lock.periodId,
    monthKey: lock.period.monthKey,
    snapshotId: lock.snapshotId,
    employeeId: lock.snapshot.employeeId,
    sequence: 1,
    status: 'ADJUSTED',
    reason: 'Approved correction',
    beforeSalaryDetails: lock.snapshot.salaryDetails,
    afterSalaryDetails: { ...lock.snapshot.salaryDetails, netSalary: 500_000, endingDebt: 1_000_000 },
    differences: { netSalary: 500_000, endingDebt: -1_000_000 },
    adjustedAt,
    previousAdjustmentId: '',
    isArchived: false
  };
  const adjustedPeriod = {
    ...savedLockedPeriod,
    status: 'ADJUSTED',
    totals: { totalSalary: 500_000, totalEndingDebt: 1_000_000 },
    totalEndingDebt: 1_000_000,
    debtCarryoverIds: [lock.carryoverId],
    debtTransferCount: 1,
    adjustmentCount: 1,
    latestAdjustmentBySnapshot: { [lock.snapshotId]: adjustmentId },
    lastAdjustmentId: adjustmentId,
    lastAdjustedAt: adjustedAt,
    lastAdjustedByEmployeeId: 'owner-01',
    updatedAt: adjustedAt
  };
  const adjustedCarry = {
    ...lock.carryover,
    amount: 1_000_000,
    status: 'adjusted_carry_over',
    adjustedByPayrollAdjustmentId: adjustmentId,
    updatedAt: adjustedAt,
    isArchived: false
  };
  const adjustmentAudit = {
    id: `audit_${adjustmentId}`,
    adjustmentId,
    companyId,
    type: 'payroll_adjustment',
    action: 'locked_payroll_adjusted',
    periodId: lock.periodId,
    monthKey: lock.period.monthKey,
    snapshotId: lock.snapshotId,
    employeeId: lock.snapshot.employeeId,
    reason: adjustment.reason,
    before: adjustment.beforeSalaryDetails,
    after: adjustment.afterSalaryDetails,
    differences: adjustment.differences,
    createdAt: adjustedAt,
    isArchived: false
  };

  await test('an official atomic adjustment succeeds without changing the original snapshot', async () => {
    const batch = writeBatch(ownerDb);
    batch.set(doc(ownerDb, pathFor(appId, 'payrollAdjustments', adjustmentId)), adjustment);
    batch.set(doc(ownerDb, pathFor(appId, 'activityLogs', adjustmentAudit.id)), adjustmentAudit);
    batch.set(doc(ownerDb, pathFor(appId, 'payrollDebtCarryovers', lock.carryoverId)), adjustedCarry);
    batch.set(doc(ownerDb, pathFor(appId, 'payrollPeriods', lock.periodId)), adjustedPeriod);
    await assertSucceeds(batch.commit());

    const originalSnapshot = await getDoc(doc(ownerDb, pathFor(appId, 'payrollSnapshots', lock.snapshotId)));
    const currentCarry = await getDoc(doc(ownerDb, pathFor(appId, 'payrollDebtCarryovers', lock.carryoverId)));
    assert.deepEqual(originalSnapshot.data().salaryDetails, lock.snapshot.salaryDetails);
    assert.equal(currentCarry.data().amount, 1_000_000);
  });

  await test('adjustment and payroll audit records remain immutable', async () => {
    const adjustmentRef = doc(ownerDb, pathFor(appId, 'payrollAdjustments', adjustmentId));
    const auditRef = doc(ownerDb, pathFor(appId, 'activityLogs', adjustmentAudit.id));
    await assertFails(updateDoc(adjustmentRef, { reason: 'Tampered' }));
    await assertFails(deleteDoc(adjustmentRef));
    await assertFails(updateDoc(auditRef, { reason: 'Tampered' }));
    await assertFails(deleteDoc(auditRef));
  });

  await test('two concurrent backdated lock attempts create no partial history', async () => {
    const concurrencyAppId = 'test-app-concurrency';
    const concurrentLock = buildLockDocuments({
      targetAppId: concurrencyAppId,
      monthKey: '2026-08',
      endingDebt: 1_000_000
    });
    const lockOnce = () => runTransaction(ownerDb, async transaction => {
      const periodRef = doc(ownerDb, pathFor(concurrencyAppId, 'payrollPeriods', concurrentLock.periodId));
      const snapshotRef = doc(ownerDb, pathFor(concurrencyAppId, 'payrollSnapshots', concurrentLock.snapshotId));
      const carryRef = doc(ownerDb, pathFor(concurrencyAppId, 'payrollDebtCarryovers', concurrentLock.carryoverId));
      const [periodSnapshot, salarySnapshot, carrySnapshot] = await Promise.all([
        transaction.get(periodRef),
        transaction.get(snapshotRef),
        transaction.get(carryRef)
      ]);
      if (periodSnapshot.exists() || salarySnapshot.exists() || carrySnapshot.exists()) {
        throw new Error('Payroll period already locked');
      }
      transaction.set(periodRef, concurrentLock.period);
      transaction.set(snapshotRef, concurrentLock.snapshot);
      transaction.set(carryRef, concurrentLock.carryover);
      transaction.set(
        doc(ownerDb, pathFor(concurrencyAppId, 'activityLogs', concurrentLock.carryLog.id)),
        concurrentLock.carryLog
      );
      transaction.set(
        doc(ownerDb, pathFor(concurrencyAppId, 'activityLogs', concurrentLock.lockLog.id)),
        concurrentLock.lockLog
      );
    });

    const outcomes = await Promise.allSettled([lockOnce(), lockOnce()]);
    assert.equal(outcomes.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(outcomes.filter(result => result.status === 'rejected').length, 1);
    await testEnvironment.withSecurityRulesDisabled(async context => {
      const adminDb = context.firestore();
      const periods = await getDocs(collection(adminDb, `artifacts/${concurrencyAppId}/public/data/payrollPeriods`));
      const snapshots = await getDocs(collection(adminDb, `artifacts/${concurrencyAppId}/public/data/payrollSnapshots`));
      const carryovers = await getDocs(collection(adminDb, `artifacts/${concurrencyAppId}/public/data/payrollDebtCarryovers`));
      assert.equal(periods.size, 1);
      assert.equal(snapshots.size, 1);
      assert.equal(carryovers.size, 1);
    });
  });

  await test('unreconciled commission cannot lock payroll or leave partial period documents', async () => {
    const control = buildLockDocuments({ targetAppId: 'test-app-commission-control', monthKey: '2026-08', endingDebt: 0 });
    await assertSucceeds(writeAtomicLock(ownerDb, control));
    const blocked = buildLockDocuments({ targetAppId: 'test-app-commission-unready', monthKey: '2026-08', endingDebt: 0 });
    blocked.snapshot.salaryDetails.commissionCalculation = { ready: false, sourceEvidence: { blockers: ['Unconfirmed return financials'] } };
    await assertFails(writeAtomicLock(ownerDb, blocked));
    await testEnvironment.withSecurityRulesDisabled(async context => {
      const record = await getDoc(doc(context.firestore(), pathFor(blocked.targetAppId, 'payrollPeriods', blocked.periodId)));
      assert.equal(record.exists(), false);
    });
  });
  assert.equal(passed, 24);
  console.log(`\nFirestore payroll rules: ${passed}/24 integration cases PASS`);
} finally {
  await testEnvironment.cleanup();
}
