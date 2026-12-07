const {
  buildAdjustedDebtCarryoverPatch, buildPayrollDebtCarryoverId, buildPayrollPeriodId,
  createPayrollAdjustment, getNextPayrollMonthKey, isPayrollPeriodLocked, normalizePayrollMonthKey,
} = require('./generated/offlineOriginalDomain.cjs');

const fail = (message, statusCode = 409) => {
  throw Object.assign(new Error(message), { statusCode });
};
const ownerRoles = ['owner', 'company_owner', 'business_owner', 'super_admin'];
const accountingRoles = ['accounting', 'accountant'];
const validId = value => typeof value === 'string' && value.length <= 300 && /^[\w-]+$/.test(value);
const money = value => Number.isSafeInteger(value) && value >= 0;

async function restorePayrollPeriod({ db, appId, claims, payload }) {
  const { companyId, appUserId, accountType, role } = claims || {};
  if (accountType !== 'employee' || !validId(companyId) || !validId(appUserId)) {
    fail('Chỉ chủ doanh nghiệp hoặc kế toán được khôi phục kỳ lương.', 403);
  }
  const { monthKey, expectedAdjustmentId, requestId } = payload || {};
  const reason = typeof payload?.reason === 'string' ? payload.reason.trim() : '';
  if (!normalizePayrollMonthKey(monthKey) || monthKey !== normalizePayrollMonthKey(monthKey)
    || !/^[a-f0-9-]{36}$/i.test(requestId || '') || !validId(expectedAdjustmentId)
    || !reason || reason.length > 500) {
    fail('Kỳ lương hoặc lý do khôi phục chưa hợp lệ.', 400);
  }
  const periodId = buildPayrollPeriodId(companyId, monthKey);
  const root = 'artifacts/' + appId + '/public/data/';
  const ref = (name, id) => db.doc(root + name + '/' + id);
  const companyRows = name => db.collection(root + name).where('companyId', '==', companyId);
  const receiptRef = db.doc('payrollPeriodRestorations/' + periodId + '_' + requestId);
  const periodRef = ref('payrollPeriods', periodId);
  const nextMonthKey = getNextPayrollMonthKey(monthKey);
  const restoredAt = new Date().toISOString();

  return db.runTransaction(async tx => {
    const [companyDoc, actorDoc, previousReceipt, periodDoc] = await Promise.all([
      tx.get(ref('companies', companyId)), tx.get(ref('employees', appUserId)), tx.get(receiptRef), tx.get(periodRef),
    ]);
    const company = companyDoc.data();
    const actor = actorDoc.data();
    const actorCanRestore = company?.ownerId === appUserId || actor?.position === 'Chủ doanh nghiệp'
      || actor?.position === 'Kế toán & nhân sự'
      || ownerRoles.includes(role) && ownerRoles.includes(actor?.role)
      || accountingRoles.includes(role) && accountingRoles.includes(actor?.role);
    if (!company || company.isArchived || actor?.companyId !== companyId || actor.isArchived || !actorCanRestore) {
      fail('Chỉ chủ doanh nghiệp hoặc kế toán được khôi phục kỳ lương.', 403);
    }
    if (previousReceipt.exists) {
      const saved = previousReceipt.data();
      if (saved.companyId !== companyId || saved.actorEmployeeId !== appUserId
        || saved.expectedAdjustmentId !== expectedAdjustmentId || saved.reason !== reason) {
        fail('Yêu cầu khôi phục đã được dùng cho thao tác khác.');
      }
      return { success: true, changedCount: saved.changedCount };
    }
    const period = periodDoc.data();
    if (!period || period.companyId !== companyId || period.monthKey !== monthKey
      || period.isArchived || !isPayrollPeriodLocked(period)
      || period.lastAdjustmentId !== expectedAdjustmentId) {
      fail('Kỳ lương đã thay đổi. Hãy tải lại trước khi khôi phục.');
    }
    const snapshotIds = period.snapshotIds;
    if (!Array.isArray(snapshotIds) || !snapshotIds.length || !snapshotIds.every(validId)
      || new Set(snapshotIds).size !== snapshotIds.length) {
      fail('Danh sách phiếu lương gốc chưa đầy đủ.');
    }
    const adjustmentIds = period.latestAdjustmentBySnapshot;
    if (!adjustmentIds || !Object.values(adjustmentIds).includes(expectedAdjustmentId)
      || Object.keys(adjustmentIds).some(id => !snapshotIds.includes(id))) {
      fail('Lịch sử điều chỉnh của kỳ lương chưa đầy đủ.');
    }

    const [laterPeriods, ...snapshotDocs] = await Promise.all([
      tx.get(companyRows('payrollPeriods')),
      ...snapshotIds.map(id => tx.get(ref('payrollSnapshots', id))),
    ]);
    if (laterPeriods.docs.some(doc => {
      const later = doc.data();
      return !later.isArchived && later.monthKey > monthKey && isPayrollPeriodLocked(later);
    })) {
      fail('Kỳ lương sau đã chốt. Hãy đối chiếu và ghi nhận chênh lệch ở kỳ sau.');
    }

    const rows = await Promise.all(snapshotDocs.map(async doc => {
      const snapshot = { ...doc.data(), id: doc.id };
      const original = snapshot.salaryDetails;
      if (snapshot.companyId !== companyId || snapshot.monthKey !== monthKey || snapshot.periodId !== periodId
        || snapshot.isArchived || !validId(snapshot.employeeId) || !money(original?.netSalary) || !money(original?.endingDebt ?? 0)) {
        fail('Có phiếu lương gốc thiếu số liệu hoặc không thuộc kỳ này.');
      }
      const previousId = adjustmentIds[snapshot.id];
      const previousDoc = previousId && validId(previousId) ? await tx.get(ref('payrollAdjustments', previousId)) : null;
      const previous = previousDoc?.exists ? { ...previousDoc.data(), id: previousId } : null;
      if (previousId && (previous?.companyId !== companyId || previous.periodId !== periodId || previous.snapshotId !== snapshot.id
        || previous.employeeId !== snapshot.employeeId || previous.isArchived || !Number.isSafeInteger(previous.sequence)
        || !money(previous.afterSalaryDetails?.netSalary) || !money(previous.afterSalaryDetails?.endingDebt))) {
        fail('Lịch sử điều chỉnh của một phiếu lương chưa đầy đủ.');
      }
      return { snapshot, original, previous, changed: Boolean(previous && (
        previous.afterSalaryDetails.netSalary !== original.netSalary
        || previous.afterSalaryDetails.endingDebt !== (original.endingDebt ?? 0)
      )) };
    }));
    const changed = rows.filter(row => row.changed);
    if (!changed.length) return { success: true, changedCount: 0 };
    if (changed.length * 2 + 2 > 500) fail('Số phiếu cần khôi phục vượt giới hạn một giao dịch Firestore.');
    const latest = { ...period.latestAdjustmentBySnapshot };
    const updates = await Promise.all(changed.map(async ({ snapshot, original, previous }) => {
      const carryoverId = buildPayrollDebtCarryoverId(companyId, nextMonthKey, snapshot.employeeId);
      const carryoverRef = ref('payrollDebtCarryovers', carryoverId);
      const [carryoverDoc, vouchers, payments] = await Promise.all([
        tx.get(carryoverRef),
        tx.get(companyRows('expenses').where('payrollSnapshotId', '==', snapshot.id).limit(1)),
        tx.get(db.collection('payrollSettlementPayments').where('tenantId', '==', companyId)
          .where('snapshotId', '==', snapshot.id).limit(1)),
      ]);
      if (!vouchers.empty || !payments.empty) fail('Có phiếu lương đã ghi nhận chi trả. Hãy đối chiếu chứng từ trước khi khôi phục.');
      const carryover = carryoverDoc.data();
      if (carryover && (carryover.companyId !== companyId || carryover.employeeId !== snapshot.employeeId
        || carryover.sourcePeriodId !== periodId || carryover.sourceSnapshotId !== snapshot.id
        || carryover.targetMonthKey !== nextMonthKey)) {
        fail('Dư nợ chuyển kỳ không còn khớp với phiếu lương.');
      }
      const adjustment = createPayrollAdjustment({
        period, snapshot, previousAdjustment: previous,
        nextNetSalary: original.netSalary, nextEndingDebt: original.endingDebt ?? 0,
        reason, adjustedAt: restoredAt, adjustedByEmployeeId: appUserId,
        adjustedByName: actor.name || '', adjustedByRole: actor.position || role || '',
      });
      adjustment.id = 'payroll_restore_' + snapshot.id + '_' + requestId;
      adjustment.restoreRequestId = requestId;
      adjustment.afterSalaryDetails = { ...original, endingDebt: original.endingDebt ?? 0 };
      const patch = buildAdjustedDebtCarryoverPatch({ adjustment, existingCarryover: carryover });
      return { adjustment, carryoverRef, patch };
    }));
    const totalSalary = rows.reduce((sum, { original }) => sum + original.netSalary, 0);
    const totalEndingDebt = rows.reduce((sum, { original }) => sum + (original.endingDebt ?? 0), 0);
    if (!money(totalSalary) || !money(totalEndingDebt)) fail('Tổng tiền của kỳ lương không hợp lệ.');
    const debtCarryoverIds = new Set(period.debtCarryoverIds || []);
    for (const { adjustment, carryoverRef, patch } of updates) {
      tx.create(ref('payrollAdjustments', adjustment.id), adjustment);
      if (patch) {
        tx.set(carryoverRef, patch);
        if (patch.isArchived) debtCarryoverIds.delete(patch.id);
        else debtCarryoverIds.add(patch.id);
      }
      latest[adjustment.snapshotId] = adjustment.id;
    }
    const restored = { id: requestId, at: restoredAt, reason, employeeCount: changed.length };
    tx.update(periodRef, {
      status: 'ADJUSTED', totals: { ...period.totals, totalSalary, totalEndingDebt }, totalEndingDebt,
      debtCarryoverIds: [...debtCarryoverIds], debtTransferCount: debtCarryoverIds.size,
      adjustmentCount: (period.adjustmentCount || 0) + changed.length,
      latestAdjustmentBySnapshot: latest, lastAdjustmentId: updates.at(-1).adjustment.id,
      lastAdjustedAt: restoredAt, lastAdjustedByEmployeeId: appUserId, updatedAt: restoredAt,
      lastRestoration: restored,
    });
    tx.create(receiptRef, {
      ...restored, periodId, monthKey, companyId, actorEmployeeId: appUserId,
      expectedAdjustmentId, changedCount: changed.length,
      adjustmentIds: updates.map(({ adjustment }) => adjustment.id),
      before: period.totals || {}, after: { totalSalary, totalEndingDebt },
    });
    return { success: true, changedCount: changed.length };
  });
}

module.exports = { restorePayrollPeriod };
