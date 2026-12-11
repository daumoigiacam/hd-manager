import assert from 'node:assert/strict';
import { readApplicationSource } from '../scripts/helpers/application-source.cjs';
import test from 'node:test';
import { appFunction } from './helpers/app-source-function.mjs';
import { matchesCompanyOrderRequestDate } from '../development/hd-manager/application/src/utils/customerOrderLifecycle.js';

const source = readApplicationSource();

test('share-only grouping runs once on demand and rebuilds for replacement source rows', () => {
  let scans = 0;
  const requestFilterDate = '2026-10-03';
  const fixture = [
    { rowKey: 'a', requestDateKey: requestFilterDate, customerId: 'c', productId: 'p', quantity: 2, billingQuantity: 1,
      billingUnit: 'Kg', quantityUnit: 'Con', unitPrice: 10, amount: 10 },
    { rowKey: 'b', requestDateKey: requestFilterDate, customerId: 'c', productId: 'p', quantity: 3, billingQuantity: 2,
      billingUnit: 'Kg', quantityUnit: 'Con', unitPrice: 10, amount: 20 },
    { rowKey: 'done', requestDateKey: requestFilterDate, customerId: 'c', productId: 'p', quantity: 99, isFullyDispatched: true },
    { rowKey: 'tomorrow', requestDateKey: '2026-10-04', customerId: 'c', productId: 'p', quantity: 27 },
  ];
  const create = rows => appFunction('getOrderRequestShareData', {
    editableCurrentDayRows: rows,
    matchesCompanyOrderRequestDate, requestFilterDate,
    isOrderRequestRowFullyDispatchedForShare: row => { scans++; return !!row.isFullyDispatched; },
    parseLooseQuantityValue: value => Number(value) || 0,
    parseLooseMoneyValue: value => Number(value) || 0,
    normalizeLookupText: value => value.toLowerCase(), roundMoneyValue: Math.round,
    compareOrderRequestRowsByRecent: () => 0, compareOrderRequestRowsByProduct: () => 0,
    groupOrderRequestShareRowsByCustomer: rows => [{ key: 'c', rows }],
  }, { memoCallback: true, scope: 'OrderRequestView' })();
  const get = create(fixture);
  assert.equal(scans, 0);
  const first = get();
  assert.equal(scans, 3);
  assert.equal(first.groupedShareableMergedRequestSheetRows.length, 1);
  const merged = first.groupedShareableMergedRequestSheetRows[0];
  assert.equal(merged.quantity, 5);
  assert.equal(merged.billingQuantity, 3);
  assert.equal(merged.amount, 30);
  assert.equal(get(), first);
  assert.equal(scans, 3);
  assert.equal(fixture[0].quantity, 2);
  const narrowed = get([fixture[1], fixture[2]]);
  assert.equal(narrowed.groupedShareableMergedRequestSheetRows[0].quantity, 3);
  const includeDispatched = get([fixture[2]], true);
  assert.equal(includeDispatched.groupedShareableMergedRequestSheetRows[0].quantity, 99);
  assert.equal(get(), first);
  assert.equal(scans, 5);
  const replacement = create([{ ...fixture[0], quantity: 10, amount: 100 }]);
  assert.equal(scans, 5);
  assert.equal(replacement().groupedShareableMergedRequestSheetRows[0].quantity, 10);
  assert.equal(scans, 6);
});

test('request fingerprint is lazy and retains tenant, actor, date and billing fields', () => {
  let calls = 0;
  const rows = [{ id: 'r1', customerId: 'c1', branchId: 'branch', productId: 'p1',
    quantity: 10, quantityUnit: 'Con', billingQuantity: 7.5, billingUnit: 'Kg',
    unitPrice: 38000, amount: 285000, note: 'note', configurationId: 'price-a' }];
  const employee = { id: 'e1', companyId: 'tenant-a', name: 'Employee' };
  const getKey = appFunction('getOrderRequestSheetAssetKey', {
    getOrderRequestShareData: () => ({ groupedShareableMergedRequestSheetRows: rows }), employee, requestFilterDate: '2026-10-03',
    getTodayString: () => '2026-10-03',
    buildStableHash: value => { calls++; return value; },
  }, { memoCallback: true, scope: 'OrderRequestView' });
  assert.equal(calls, 0);
  const original = getKey();
  assert.equal(calls, 1);
  const fingerprint = JSON.parse(original.slice(original.indexOf('{')));
  assert.equal(fingerprint.rows[0].billingQuantity, 7.5);
  assert.equal(fingerprint.rows[0].quantity, 10);
  assert.equal(fingerprint.rows[0].amount, 285000);
  assert.equal(fingerprint.rows[0].branchId, 'branch');
  assert.equal(fingerprint.rows[0].configurationId, 'price-a');
  assert.notEqual(getKey(undefined, 'Toàn công ty'), original);
  const historical = getKey(undefined, '', '2026-10-02');
  assert.notEqual(historical, original);
  assert.match(historical, /\|2026-10-02\|/);
  rows[0] = { ...rows[0], unitPrice: 40000, amount: 300000 };
  assert.notEqual(getKey(), original);
  employee.companyId = 'tenant-b';
  assert.ok(getKey().startsWith('order_request_sheet_v2|tenant-b|e1|2026-10-03|'));
  rows.length = 0;
  const previous = calls;
  assert.equal(getKey(), '');
  assert.equal(calls, previous);
});

test('request images warm up after scope selection and use validated cache on the explicit share', () => {
  assert.doesNotMatch(source, /ORDER_REQUEST_SHARE_WARMUP_EVENT|notifyOrderRequestShareWarmup/);
  assert.match(source, /reason: 'share_scope', shareData, scopeLabel: scope.scopeLabel, date: requestShareDate/);
  assert.match(source, /onPrepareShare=\{!isNativeRuntime\(\) && typeof navigator.share === 'function'/);
  assert.match(source, /\? cached\.blobs : await prepareOrderRequestSheetBlobs\(\{ reason: 'share_click', shareData, scopeLabel, date \}\)/);
  assert.match(source, /hasCompleteOrderRequestShareBlobSet\(cached\?\.blobs, expectedBlobCount\)/);
  assert.match(source, /readPersistentShareImageAsset\(cacheKey, SHARE_IMAGE_CACHE_TTL_MS\)/);
  assert.match(source, /orderRequestSheetPendingCacheRef\.current\.get\(cacheKey\)/);
  assert.match(source, /await requireSharedWriteConfirmation\(writeResult, 'orderRequests', requestId\)/);
});
