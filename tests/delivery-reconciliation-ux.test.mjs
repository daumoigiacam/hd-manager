import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { readApplicationSource } from '../scripts/helpers/application-source.cjs';

import {
  DELIVERY_RECONCILIATION_INITIAL_CUSTOMER_LIMIT,
  buildPendingDeliveryReconciliationGroups,
  calculateDeliveryActualCollectionTotal,
  countPendingDeliveryReconciliationDispatches,
  getVisibleDeliveryReconciliationGroups,
  resolveDeliveryCollectionDraftAmount,
} from '../src/utils/deliveryReconciliationUx.js';

const test = (name, callback) => {
  callback();
  console.log(`PASS ${name}`);
};

const createGroup = (index, rows) => ({
  key: `customer-${index}`,
  customerName: `Customer ${index}`,
  rows,
});

const createRow = (id, overrides = {}) => ({
  dispatch: { id },
  productLabel: 'Product',
  dispatchWeight: 10,
  unitPrice: 50_000,
  totalAmount: 500_000,
  report: null,
  ...overrides,
});

test('keeps only unreported dispatches and preserves customer grouping', () => {
  const groups = [
    createGroup(1, [
      createRow('dispatch-1'),
      createRow('dispatch-2', { report: { id: 'report-2' } }),
      createRow('dispatch-3', { dispatchWeight: 5, totalAmount: 250_000 }),
    ]),
    createGroup(2, [createRow('dispatch-4', { report: { id: 'report-4' } })]),
  ];

  const pending = buildPendingDeliveryReconciliationGroups(groups);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].key, 'customer-1');
  assert.deepEqual(pending[0].rows.map((row) => row.dispatch.id), ['dispatch-1', 'dispatch-3']);
  assert.equal(pending[0].pendingCount, 2);
  assert.equal(pending[0].productWeightLines[0].weight, 15);
  assert.equal(pending[0].paymentSummaryTotal, 750_000);
});

test('optimistic completion removes a saved dispatch before realtime sync returns', () => {
  const groups = [createGroup(1, [createRow('dispatch-1'), createRow('dispatch-2')])];
  const pending = buildPendingDeliveryReconciliationGroups(groups, new Set(['dispatch-1']));

  assert.equal(pending.length, 1);
  assert.deepEqual(pending[0].rows.map((row) => row.dispatch.id), ['dispatch-2']);
  assert.equal(countPendingDeliveryReconciliationDispatches(pending), 1);
});

test('groups and totals quantity-priced products without treating them as Kg', () => {
  const groups = [createGroup(1, [
    createRow('dispatch-box-1', {
      productLabel: 'Vịt nguyên con',
      dispatchWeight: 12.5,
      pricingUnit: 'Con',
      pricingQuantity: 5,
      unitPrice: 100_000,
      totalAmount: 500_000,
    }),
    createRow('dispatch-box-2', {
      productLabel: 'Vịt nguyên con',
      dispatchWeight: 7.5,
      pricingUnit: 'Con',
      pricingQuantity: 3,
      unitPrice: 100_000,
      totalAmount: 300_000,
    }),
  ])];

  const pending = buildPendingDeliveryReconciliationGroups(groups);
  const line = pending[0].productWeightLines[0];
  assert.equal(line.pricingUnit, 'Con');
  assert.equal(line.pricingQuantity, 8);
  assert.equal(line.weight, 8);
  assert.equal(pending[0].paymentSummaryTotal, 800_000);
});

test('recalculates collection total from actual Kg or Con using the configured pricing unit', () => {
  const weightPricedRows = [{
    pricingUnit: 'Kg',
    unitPrice: 55_000,
    actualWeightKg: 33.5,
    actualQuantity: 20,
    actualQuantityUnit: 'Con',
  }];
  assert.equal(calculateDeliveryActualCollectionTotal(weightPricedRows), 1_842_500);

  weightPricedRows[0].actualWeightKg = 32.5;
  assert.equal(calculateDeliveryActualCollectionTotal(weightPricedRows), 1_787_500);
  assert.equal(calculateDeliveryActualCollectionTotal([{
    pricingUnit: 'Con',
    unitPrice: 100_000,
    actualWeightKg: 33.5,
    actualQuantity: 20,
    actualQuantityUnit: 'Con',
  }]), 2_000_000);
});

test('keeps collection amount live until the user intentionally enters a partial payment', () => {
  assert.equal(resolveDeliveryCollectionDraftAmount({
    suggestedAmount: 1_842_500,
    currentAmount: '',
    incomePanelOpen: true,
  }), 1_842_500);
  assert.equal(resolveDeliveryCollectionDraftAmount({
    suggestedAmount: 1_787_500,
    currentAmount: 1_842_500,
    incomePanelOpen: true,
  }), 1_787_500);
  assert.equal(resolveDeliveryCollectionDraftAmount({
    suggestedAmount: 1_787_500,
    currentAmount: 1_000_000,
    incomePanelOpen: true,
    manuallyEdited: true,
  }), 1_000_000);
});

test('shows six customers by default and all customers when expanded', () => {
  const groups = Array.from({ length: 8 }, (_, index) => (
    createGroup(index + 1, [createRow(`dispatch-${index + 1}`)])
  ));
  const pending = buildPendingDeliveryReconciliationGroups(groups);

  assert.equal(DELIVERY_RECONCILIATION_INITIAL_CUSTOMER_LIMIT, 6);
  assert.equal(getVisibleDeliveryReconciliationGroups(pending, false).length, 6);
  assert.equal(getVisibleDeliveryReconciliationGroups(pending, true).length, 8);
  assert.equal(countPendingDeliveryReconciliationDispatches(pending), 8);
});

test('pending list preparation stays well below one frame for a large workday', () => {
  const groups = Array.from({ length: 1_000 }, (_, index) => (
    createGroup(index + 1, [createRow(`dispatch-${index + 1}`)])
  ));
  const startedAt = performance.now();
  const pending = buildPendingDeliveryReconciliationGroups(groups);
  const visible = getVisibleDeliveryReconciliationGroups(pending, false);
  const elapsedMs = performance.now() - startedAt;

  assert.equal(visible.length, 6);
  assert.ok(elapsedMs < 16, `List preparation took ${elapsedMs.toFixed(2)} ms`);
  console.log(`INFO 1000 groups prepared in ${elapsedMs.toFixed(2)} ms; initial cards 1000 -> ${visible.length}`);
});

const appSource = readApplicationSource();

test('the delivery overview uses the pending-only projection and removes reported dispatches', () => {
  assert.match(appSource, /<DeliveryOverview\s+rows=\{overviewRows\} pendingCount=\{basePendingReconciliationGroups\.length\}/);
  assert.match(appSource, /getVisibleDeliveryReconciliationGroups\(\s*pendingReconciliationGroups/);
  assert.match(appSource, /stageReportedReconciliationRows\(rowsToSave\.map\(row => row\.dispatchId\)\)/);
  assert.match(appSource, /sessionStorage\.setItem\(reconciliationExpandedSessionKey/);
  assert.match(appSource, /calculateDeliveryActualCollectionTotal\(billingRows\)/);
  assert.match(appSource, /resolveDeliveryCollectionDraftAmount\(\{/);
  assert.doesNotMatch(appSource, />Danh sách đối chiếu<\/h3>/);
});

test('delivery actual rows show the frozen dispatched-order selling price instead of package input', () => {
  const deliveryReportSource = appSource.slice(
    appSource.indexOf('function DeliveryReportView'),
    appSource.indexOf('function WarehouseImportView'),
  );

  assert.match(deliveryReportSource, /<span>Giá<\/span>/);
  assert.match(deliveryReportSource, /formatCurrency\(pricing\.unitPrice\)/);
  assert.doesNotMatch(deliveryReportSource, /placeholder="Bọc"/);
  assert.match(deliveryReportSource, /source: 'dispatch_snapshot'/);
  assert.match(deliveryReportSource, /source: requestSnapshot\.hasFrozenPricing \? 'order_snapshot' : 'legacy_order'/);
  assert.match(deliveryReportSource, /b\.requestDateMs - a\.requestDateMs/);
});

test('shared delivery report keeps each product on its own row with its original quantity unit', () => {
  const shareTableStart = appSource.indexOf('const handleShareDeliveryReportTable = async () => {');
  const shareTableSource = appSource.slice(
    shareTableStart,
    appSource.indexOf('const openCashflowEditor = ', shareTableStart),
  );

  assert.match(shareTableSource, /reportCustomerGroups\.flatMap\(\(group, index\) => group\.reports\.map/);
  assert.match(shareTableSource, /productSummary: line\.productLabel/);
  assert.match(shareTableSource, /formatNumber\(line\.reportQuantity\) \+ ' ' \+ line\.quantityUnit/);
  assert.match(shareTableSource, /\{ title: 'Kg', key: 'weightKg'/);
  assert.match(shareTableSource, /\{ title: 'Số lượng', key: 'quantity'/);
  assert.doesNotMatch(shareTableSource, /title: 'Bọc'/);
  assert.doesNotMatch(shareTableSource, /packageCount:/);
});

console.log('\n11 delivery reconciliation UX tests passed.');
