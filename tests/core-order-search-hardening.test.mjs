import test from 'node:test';
import assert from 'node:assert/strict';
import { appFunction } from './helpers/app-source-function.mjs';
import { readApplicationSource } from '../scripts/helpers/application-source.cjs';
import { createSearchRecordIndexAsync, getInvoiceSearchFields, searchRecords } from '../src/services/searchEngine.js';

const orders = Array.from({ length: 1800 }, (_, i) => ({ id: `order-${i}`, customerId: `c${i % 360}`,
  date: '2026-10-02', amount: i * 100, items: [{ description: `Sản phẩm ${i % 600}` }] }));
const customers = new Map(Array.from({ length: 360 }, (_, i) => [`c${i}`, { name: `Khách ${i}`, phone: `090000${i}`, code: `KH${i}` }]));
async function makeSearch(source = orders, lookup = customers) {
  let builds = 0;
  let fieldReads = 0;
  const fields = appFunction('getPreparedOrderSearchFields', {
    customerLookup: lookup, products: [], orderSearchProductLookup: new Map(), getInvoiceSearchFields,
    buildLineItemProductSearchText: item => { fieldReads++; return item.description; },
  }, { memoCallback: true });
  const index = await createSearchRecordIndexAsync(source, fields, { yieldTask: () => Promise.resolve() });
  builds++;
  return { search: index.search, counts: () => ({ builds, fieldReads }) };
}
test('order search prepares outside render; queries reuse one index without re-normalizing fields', async () => {
  const run = await makeSearch();
  assert.deepEqual(run.search(''), orders);
  assert.deepEqual(run.counts(), { builds: 1, fieldReads: 1800 });
  for (const query of ['Sản', 'Sản phẩm', 'sản phẩm 12', 'Khách 2', '0900', 'KH20', 'HD1799', 'absent']) {
    const expected = searchRecords(orders, query, order => getInvoiceSearchFields(order, {
      getItemText: order => order.items.map(item => item.description).join(' '),
      getCustomerText: order => { const c = customers.get(order.customerId); return [c?.name, c?.phone, c?.code]; },
    }));
    assert.deepEqual(run.search(query), expected);
  }
  assert.deepEqual(run.counts(), { builds: 1, fieldReads: 1800 });
});
test('new filter/data/customer scope does not return stale or foreign results', async () => {
  const original = await makeSearch();
  original.search('Khách');
  const updated = [{ ...orders[0], customerId: 'other', items: [{ description: 'Changed' }] }];
  const next = await makeSearch(updated, new Map([['other', { name: 'New tenant' }]]));
  assert.deepEqual(next.search('New tenant'), updated);
  assert.deepEqual(next.search('Khách'), []);
  assert.deepEqual(next.counts(), { builds: 1, fieldReads: 1 });
});
test('invoice detail search accepts historical dates, delivery addresses, line notes and displayed amounts', async () => {
  const old = { id: 'old-invoice', invoiceCode: 'HD192025', date: '2025-06-19T07:00:00+07:00',
    deliveryAddress: 'Kho Tân Định', amount: 3184500, status: 'unpaid',
    items: [{ description: 'Vịt móc', note: 'Gửi xe Hoàng Long', unitPrice: 91250 }] };
  const recent = { id: 'recent-invoice', date: '2026-12-05', amount: 912000 };
  const index = await createSearchRecordIndexAsync([old, recent], getInvoiceSearchFields);
  for (const term of ['19/06/2025', 'tan dinh', 'xe hoang long', '3.184.500', '91250', 'con no', 'HD192025']) {
    assert.deepEqual(index.search(term), [old], term);
  }
});
test('cooperative normalized snapshots keep null filtering and original mapping semantics', () => {
  let calls = 0;
  const iterator = appFunction('buildOrderViewProjectionSteps', {
    buildOrderViewModel: row => row.id === 'order-0' ? { ...row, amount: 42 } : row,
    normalizeOrderPaymentSnapshot: row => { calls++; return row.id === 'order-1' ? null : row; },
  })(orders, {});
  let step;do{step=iterator.next()}while(!step.done);
  const snapshots=step.value.snapshots;
  assert.equal(calls, 1800);
  assert.equal(snapshots.length, 1799);
  assert.equal(snapshots[0].amount, 42);
  assert.strictEqual(snapshots[1], orders[2]);
});
test('delivery scroll requests coalesce and release their timer after firing', () => {
  const timers = new Map();
  let id = 0;
  let scrolls = 0;
  const opened = [];
  let mobile = false;
  let mobileScrolls = 0;
  const deliveryFormScrollTimerRef = { current: null };
  const scroll = appFunction('scrollToDeliveryReportForm', {
    window: {
      setTimeout: callback => { timers.set(++id, callback); return id; },
      clearTimeout: key => timers.delete(key),
      matchMedia: () => ({ matches: mobile }),
    },
    setDeliveryComposerOpen: value => opened.push(value),
    deliveryFormScrollTimerRef,
    deliveryReportFormRef: { current: { scrollIntoView: () => scrolls++ } },
    deliveryOverviewRef: { current: { scrollIntoView: () => mobileScrolls++ } },
  });
  scroll(); scroll(); scroll();
  assert.equal(timers.size, 1);
  const fireTimer = () => {
    const [key, callback] = timers.entries().next().value;
    timers.delete(key);
    callback();
  };
  fireTimer();
  assert.deepEqual(opened, [true, true, true]);
  assert.equal(scrolls, 1);
  assert.equal(mobileScrolls, 0);
  assert.equal(deliveryFormScrollTimerRef.current, null);
  mobile = true;
  scroll();
  fireTimer();
  assert.equal(scrolls, 1);
  assert.equal(mobileScrolls, 1);
  assert.equal(deliveryFormScrollTimerRef.current, null);
  const source = readApplicationSource();
  assert.match(source, /useEffect\(\(\) => \(\) => \{[^]*?window\.clearTimeout\(deliveryFormScrollTimerRef\.current\);\s*\}, \[\]\)/);
});
