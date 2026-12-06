import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readApplicationRootSource, readApplicationSourceRoot } from '../scripts/helpers/application-source.cjs';
import {
  getRelatedShareCollectionItems,
  upsertOrderIntoShareCollection
} from '../src/utils/orderShareCache.js';

const originalOrder = {
  id: 'order-1',
  customerId: 'customer-1',
  amount: 100000,
  updatedAt: '2026-08-09T10:00:00.000Z'
};
const relatedOrder = {
  id: 'order-2',
  customerId: 'customer-1',
  amount: 50000,
  updatedAt: '2026-08-08T10:00:00.000Z'
};
const updatedOrder = {
  ...originalOrder,
  paymentAmount: 100000,
  paymentLookupSyncedAt: '2026-08-09T10:00:02.000Z',
  updatedAt: '2026-08-09T10:00:02.000Z'
};
const source = [originalOrder, relatedOrder];

const canonical = upsertOrderIntoShareCollection(source, updatedOrder);
assert.notEqual(canonical, source, 'An updated order must produce a canonical share collection.');
assert.equal(canonical[0], updatedOrder, 'The share context must use the latest order snapshot.');
assert.equal(source[0], originalOrder, 'Canonicalization must not mutate application state.');

const beforeRelated = getRelatedShareCollectionItems(source, 'customer-1', 'order-1');
const afterRelated = getRelatedShareCollectionItems(canonical, 'customer-1', 'order-1');
assert.deepEqual(
  beforeRelated.map(order => order.id),
  ['order-2'],
  'The current invoice must not invalidate its own related-order fingerprint.'
);
assert.deepEqual(
  afterRelated.map(order => order.id),
  ['order-2'],
  'A QR update on the current invoice must keep the related-order fingerprint stable.'
);

assert.equal(
  upsertOrderIntoShareCollection(source, originalOrder),
  source,
  'An already canonical collection should retain its reference for fingerprint caching.'
);

const appSource = readApplicationRootSource();
const ordersViewSource = readFileSync(join(readApplicationSourceRoot(), 'src/features/legacy/OrderManagementView.jsx'), 'utf8');
assert.match(
  appSource,
  /prepareOrderShareNativeFile\(orderForShare, blob, reason\)/,
  'Background invoice preparation must also prepare the native share file.'
);
assert.match(
  ordersViewSource,
  /blob:\s*asset\.blob,\s*direct:\s*true/,
  'The invoice share action must hand off the prepared PNG directly.'
);
assert.match(
  ordersViewSource,
  /reason:\s*'order_detail_opened_or_refreshed'/,
  'Opening an existing invoice must warm its share asset before the share button is pressed.'
);
assert.match(
  appSource,
  /SALES_INVOICE_SHARE_LAYOUT_VERSION\s*=\s*'green-receipt-v6'/,
  'Invoices using the reconciled balance must not reuse PNGs with an older balance calculation.'
);
assert.match(
  appSource,
  /blob\s*=\s*await drawSalesInvoiceShareImage\(\{ order: orderForShare, company, customers, orders, payments \}\)/,
  'The share asset must render the green invoice share design rather than a selectable template.'
);
assert.match(
  appSource,
  /getOrderSharePaymentDueAmount\(order, customers, orders, payments\)/,
  'QR creation must include an order that has just been saved but is not yet in React state.'
);
assert.doesNotMatch(
  appSource,
  /requestIdleCallback\(run,\s*\{\s*timeout:\s*250\s*\}\)/,
  'Sales invoice warmup must not wait for requestIdleCallback.'
);

console.log('Order share cache tests passed.');
