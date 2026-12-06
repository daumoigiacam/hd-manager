const toText = (value = '') => `${value ?? ''}`.trim();

const normalizeText = (value = '') => toText(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

const DELIVERY_STATUS_LABELS = {
  delivered: 'Đã giao',
  in_transit: 'Đang giao',
  pending: 'Chưa giao',
};

/**
 * @param {import('../features/warehouse/warehouseDispatchContracts.js').DispatchPresentationRow} dispatch
 * @param {import('../features/warehouse/warehouseDispatchContracts.js').DispatchDeliveryReport | null} deliveryReport
 */
export const resolveWarehouseDispatchDeliveryStatus = (dispatch = {}, deliveryReport = null) => {
  const reportStatus = normalizeText(
    deliveryReport?.deliveryStatus
    || deliveryReport?.trackingStatus
    || deliveryReport?.status
  );
  const dispatchStatus = normalizeText(
    dispatch.deliveryStatus
    || dispatch.trackingStatus
    || dispatch.fulfillmentStatus
    || dispatch.status
  );
  const status = reportStatus || dispatchStatus;

  if (
    deliveryReport?.id
    || deliveryReport?.deliveredAt
    || ['delivered', 'da giao'].includes(status)
  ) {
    return { key: 'delivered', label: DELIVERY_STATUS_LABELS.delivered };
  }

  if (toText(dispatch.deliveryStatusKey) && toText(dispatch.deliveryStatusLabel)) {
    return {
      key: toText(dispatch.deliveryStatusKey),
      label: toText(dispatch.deliveryStatusLabel),
    };
  }

  if (['shipping', 'in transit', 'in_transit', 'out for delivery', 'dang giao'].includes(status)) {
    return { key: 'in_transit', label: DELIVERY_STATUS_LABELS.in_transit };
  }

  if (!status || ['pending', 'assigned', 'draft', 'new', 'cho giao', 'chua giao'].includes(status)) {
    return { key: 'pending', label: DELIVERY_STATUS_LABELS.pending };
  }

  return { key: status, label: toText(dispatch.deliveryStatus || dispatch.trackingStatus || dispatch.fulfillmentStatus || dispatch.status) };
};

/**
 * @template {import('../features/warehouse/warehouseDispatchContracts.js').DispatchPresentationRow} Row
 * @param {{ rows?: readonly Row[] }} input
 */
export const buildWarehouseDispatchPresentationGroups = ({ rows = [] } = {}) => {
  /** @type {Map<string, import('../features/warehouse/warehouseDispatchContracts.js').DispatchPresentationGroup<Row>>} */
  const groups = new Map();

  rows.forEach((row, index) => {
    const customerId = toText(row.customerId || row.customerID);
    const customerName = toText(row.customerName || row.customerNameSnapshot) || 'Khách hàng';
    const nameKey = customerName.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
    // Older slips without an ID can only be grouped by a recorded name.
    const key = customerId ? 'customer:' + customerId
      : nameKey === 'khách hàng' ? 'row:' + index : 'name:' + nameKey;
    const group = groups.get(key);
    if (group) {
      group.rows.push(row);
    } else {
      groups.set(key, { key, customerName, rows: [row] });
    }
  });

  return Array.from(groups.values());
};
