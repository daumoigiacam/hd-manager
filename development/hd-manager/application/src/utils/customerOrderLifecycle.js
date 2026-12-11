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

const customerOrderEditFields = [
  'date', 'requestedDeliveryDate', 'note', 'items', 'primaryItem', 'customerBranches',
  'hasMultipleBranches', 'branchId', 'branchName', 'branchAddress', 'customerBranchId',
  'customerBranchName', 'productId', 'productName', 'quantity', 'unit', 'orderUnit',
  'basePriceUnit', 'conversionFactor', 'unitPrice', 'totalAmount',
];

export const pickCustomerOrderEdits = (draft) => Object.fromEntries(
  customerOrderEditFields.filter(field => Object.hasOwn(draft, field)).map(field => [field, draft[field]]),
);
