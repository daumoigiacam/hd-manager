import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWarehouseDispatchPresentationGroups,
  resolveWarehouseDispatchDeliveryStatus,
} from '../src/utils/warehouseDispatchGrouping.js';
import { getGroupedRowPage } from '../src/services/groupedRowPage.js';

const slip = (id, overrides = {}) => Object.freeze({
  id, customerId: 'customer-a', customerName: 'Chị Lý Lò',
  productId: 'duck', quantity: 4, assignedDriverId: 'driver-a', ...overrides,
});

test('one customer keeps all slips under one name even across shipments, drivers, and delivery statuses', () => {
  const first = slip('line-1', { shipmentId: 'shipment-a', deliveryStatus: 'pending' });
  const second = slip('line-2', { shipmentId: 'shipment-b', productId: 'chicken', quantity: 7, assignedDriverId: 'driver-b', deliveryStatus: 'shipping' });
  const third = slip('line-3', { shipmentId: 'shipment-c', deliveryStatus: 'delivered' });
  const other = slip('line-4', { customerId: 'customer-b', customerName: 'Anh Chiến Lò' });
  const groups = buildWarehouseDispatchPresentationGroups({ rows: [first, other, second, third] });

  assert.deepEqual(groups.map(group => group.customerName), ['Chị Lý Lò', 'Anh Chiến Lò']);
  assert.deepEqual(groups.map(group => group.rows.map(row => row.id)), [['line-1', 'line-2', 'line-3'], ['line-4']]);
  assert.equal(groups[0].rows[0], first);
  assert.equal(groups[0].rows[1], second);
  assert.equal(groups[0].rows[2], third);
  assert.deepEqual(groups[0].rows.map(row => resolveWarehouseDispatchDeliveryStatus(row).label), ['Chưa giao', 'Đang giao', 'Đã giao']);
});

test('distinct customer IDs stay separate even when names match; an older spelling for the same ID joins its group', () => {
  const groups = buildWarehouseDispatchPresentationGroups({ rows: [
    slip('line-1'),
    slip('line-2', { customerId: 'customer-b' }),
    slip('line-3', { customerId: '', customerID: 'customer-a', customerName: 'Lý Lò' }),
  ] });
  assert.deepEqual(groups.map(group => group.rows.map(row => row.id)), [['line-1', 'line-3'], ['line-2']]);
});

test('legacy name groups preserve accents and do not join missing names or known customer IDs', () => {
  const legacy = (id, customerName) => slip(id, { customerId: '', customerName });
  const groups = buildWarehouseDispatchPresentationGroups({ rows: [
    legacy('one', 'Chị Lý Lò'),
    legacy('two', '  CHỊ  LÝ LÒ '.normalize('NFD')),
    legacy('three', 'Chị Ly Lo'),
    legacy('four', ''),
    legacy('five', 'Khách hàng'),
    slip('six'),
  ] });
  assert.deepEqual(groups.map(group => group.rows.map(row => row.id)), [['one', 'two'], ['three'], ['four'], ['five'], ['six']]);
});

test('pagination retains every editable slip and repeats its customer heading when a group spans two pages', () => {
  const rows = Array.from({ length: 21 }, (_, index) => slip('line-' + index));
  const groups = buildWarehouseDispatchPresentationGroups({ rows });
  const first = getGroupedRowPage(groups, 0, 20);
  const next = getGroupedRowPage(groups, 20, 20);
  assert.equal(next.items[0].customerName, first.items[0].customerName);
  assert.deepEqual([...first.items[0].rows, ...next.items[0].rows], rows);
  assert.equal(next.items[0].rows[0], rows[20]);
});

test('delivery report and saved statuses remain specific to each slip', () => {
  const pending = slip('pending');
  assert.deepEqual(resolveWarehouseDispatchDeliveryStatus(pending), { key: 'pending', label: 'Chưa giao' });
  assert.deepEqual(resolveWarehouseDispatchDeliveryStatus(pending, { id: 'report' }), { key: 'delivered', label: 'Đã giao' });
  assert.deepEqual(resolveWarehouseDispatchDeliveryStatus(slip('saved', { deliveryStatusKey: 'delivered', deliveryStatusLabel: 'Đã giao' })), {
    key: 'delivered', label: 'Đã giao',
  });
  assert.deepEqual(resolveWarehouseDispatchDeliveryStatus(slip('hold', { deliveryStatus: 'on_hold' })), { key: 'on_hold', label: 'on_hold' });
});
