export function canViewCustomerDebtRecord(customer, { canViewAll, canViewAssigned, isDriver, employeeId }) {
  if (!customer || customer.isArchived) return false;
  if (canViewAll) return true;
  if (!canViewAssigned || !employeeId) return false;
  if (isDriver) return (customer.allowedDriverIds || []).includes(employeeId);
  return customer.empId === employeeId;
}

export function buildDebtReceiptPayment({ customerId, amount, draft, employee, isDriver, matchedOrderId = '', matchedOrderCode = '' }) {
  const cash = draft.method === 'Tiền mặt';
  const collectorName = employee?.name || employee?.displayName || 'Người thu';
  return {
    clientMutationId: draft.clientMutationId,
    customerId,
    amount,
    date: draft.date,
    method: draft.method,
    note: matchedOrderCode ? `Thu nợ ${matchedOrderCode}` : 'Thu công nợ',
    bankContent: matchedOrderCode ? `TT ${matchedOrderCode}` : '',
    referenceCode: matchedOrderCode,
    matchedOrderId,
    matchedOrderCode,
    sourceOrderId: matchedOrderId,
    allocateOldestFirst: !matchedOrderId,
    allocationMode: matchedOrderId ? 'matched_order_first' : 'oldest_first',
    sourceType: matchedOrderId ? 'debt_order_payment' : cash ? (isDriver ? 'driver_cash' : 'accounting_cash') : 'customer_transfer',
    sourceLabel: matchedOrderId
      ? (cash ? 'Thu nợ tiền mặt tại sổ nợ' : 'Thu nợ chuyển khoản tại sổ nợ')
      : (cash ? 'Thu tiền mặt' : 'Khách chuyển khoản'),
    empId: employee?.id || '',
    createdByEmpId: employee?.id || '',
    collectorEmpId: employee?.id || '',
    collectedByEmpId: employee?.id || '',
    collectorName,
    collectedByName: collectorName,
  };
}
