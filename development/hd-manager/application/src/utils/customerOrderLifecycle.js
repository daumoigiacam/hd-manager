export const customerOrderPendingStatus = Object.freeze({
  status: 'pending',
  reviewStatus: 'pending',
  reviewStatusLabel: 'Chờ công ty duyệt',
  customerApprovalStatus: 'pending',
  employeeApprovalStatus: 'pending',
  needsEmployeeApproval: true,
});

export const customerOrderCancelledStatus = Object.freeze({
  status: 'cancelled',
  reviewStatus: 'cancelled',
  reviewStatusLabel: 'Đã hủy',
  customerApprovalStatus: 'cancelled',
  employeeApprovalStatus: 'cancelled',
  needsEmployeeApproval: false,
});

export const isCustomerOrderAwaitingCompany = (order = {}) => (
  order.source === 'customer_portal'
  && order.createdByRole === 'customer'
  && order.isArchived !== true
  && order.status === 'pending'
  && (order.reviewStatus || 'pending') === 'pending'
  && (order.employeeApprovalStatus || 'pending') === 'pending'
  && !order.approvedAt
  && !order.rejectedAt
  && !order.customerCancelledAt
  && order.customerConfirmedReceived !== true
);

export const isCustomerOrderCancelledByCustomer = (order = {}) => (
  order.source === 'customer_portal' && order.status === 'cancelled' && Boolean(order.customerCancelledAt)
);

export const matchesCompanyOrderRequestDate = (order, deliveryDate, dateWasSelected) => {
  if (!deliveryDate || order.requestDateKey === deliveryDate) return true;
  if (dateWasSelected || order.source !== 'customer_portal') return false;
  if (isCustomerOrderAwaitingCompany(order)) return true;
  const submittedAt = new Date(order.customerSubmittedAt || order.createdAt || '');
  if (!Number.isFinite(submittedAt.getTime())) return false;
  const day = [submittedAt.getMonth() + 1, submittedAt.getDate()].map(value => String(value).padStart(2, '0'));
  return [submittedAt.getFullYear(), ...day].join('-') === deliveryDate;
};

export const isCustomerOrderUnitAwaitingPrice = (line = {}) => (
  ['MISSING_BILLING_QUANTITY', 'ACTUAL_UNIT_NOT_ALLOWED'].includes(line.billingSnapshotError)
  && line.actualQuantity > 0 && Boolean(line.orderUnit && line.basePriceUnit)
);

const customerOrderEditFields = [
  'date', 'requestedDeliveryDate', 'note', 'items', 'primaryItem', 'customerBranches',
  'hasMultipleBranches', 'branchId', 'branchName', 'branchAddress', 'customerBranchId',
  'customerBranchName', 'productId', 'productName', 'quantity', 'unit', 'orderUnit',
  'basePriceUnit', 'conversionFactor', 'unitPrice', 'totalAmount',
];

export const pickCustomerOrderEdits = (draft) => Object.fromEntries(
  customerOrderEditFields.filter(field => Object.hasOwn(draft, field)).map(field => [field, draft[field]]),
);
