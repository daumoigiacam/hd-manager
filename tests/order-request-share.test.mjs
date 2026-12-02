import assert from 'node:assert/strict';
import {buildOrderRequestSharePagesByCustomer} from '../src/utils/orderRequestShareGrouping.js';
import { readApplicationSource } from '../scripts/helpers/application-source.cjs';
import {
  buildOrderRequestShareFiles,
  prepareOrderRequestNativeFiles,
  hasCompleteOrderRequestShareBlobSet, isCompleteOrderRequestPng
} from '../src/utils/orderRequestShare.js';

const blobs = [1, 2, 3, 4].map((page) => new Blob([`page-${page}`], { type: 'image/png' }));

assert.equal(hasCompleteOrderRequestShareBlobSet(blobs, 4), true);
assert.equal(hasCompleteOrderRequestShareBlobSet(blobs.slice(0, 1), 4), false);
assert.equal(
  hasCompleteOrderRequestShareBlobSet([...blobs.slice(0, 3), new Blob([], { type: 'image/png' })], 4),
  false,
  'an empty page must never be treated as a complete share set'
);

const files = buildOrderRequestShareFiles(blobs, 'bang-don-dat-hang', File);
assert.equal(files.length, 4, 'all four rendered pages must become share files');
assert.deepEqual(
  files.map((file) => file.name),
  [
    'bang-don-dat-hang-trang-1.png',
    'bang-don-dat-hang-trang-2.png',
    'bang-don-dat-hang-trang-3.png',
    'bang-don-dat-hang-trang-4.png'
  ]
);
assert.deepEqual(files.map((file) => file.type), ['image/png', 'image/png', 'image/png', 'image/png']);
assert.deepEqual(
  await Promise.all(files.map(async (file) => new TextDecoder().decode(await file.arrayBuffer()))),
  ['page-1', 'page-2', 'page-3', 'page-4']
);

const appSource = readApplicationSource();
assert.match(appSource, /hasCompleteOrderRequestShareBlobSet\(persistedBlobs, expectedBlobCount\)/);
assert.match(appSource, /entries: getOrderRequestSheetEntries\(blobs, date\)/);
assert.doesNotMatch(appSource, /Retry the same complete file set without optional text/);
assert.match(appSource, /await createShareArchive\(getOrderRequestSheetEntries\(blobs, date\)\)/);

console.log('Order request multi-image share tests: PASS (4/4 files preserved).');

let active = 0;
const names = [];
const write = async name => {
  assert.equal(active++, 0, 'native base64 writes must be sequential');
  await Promise.resolve();
  active--;
  names.push(name);
  return { uri: `file:///${name}` };
};
assert.equal((await prepareOrderRequestNativeFiles(blobs, 'orders', write)).length, 4);
await prepareOrderRequestNativeFiles(blobs, 'orders', write);
assert.equal(new Set(names).size, 8, 'later shares must not overwrite files still being consumed');
await assert.rejects(prepareOrderRequestNativeFiles(blobs, 'orders', async () => ({ uri: '' })));
await assert.rejects(prepareOrderRequestNativeFiles(blobs, 'orders', async () => ({ uri: 'same' })));
await assert.rejects(prepareOrderRequestNativeFiles([new Blob([])], 'orders', write));

// Force both a long customer group and a single row much taller than an image.
const noteLines = Array.from({ length: 118 }, (_, i) => 'note-' + i);
const tall = {productLines: noteLines, quantityLines: ['6'], sizeLines: ['14 kg'], priceLines: ['90.000'], height: 3564};
const simple = Array.from({length: 55}, (_, i) => ({...tall, productLines: ['item-'+i], height: 62}));
const MAX_HEIGHT = 1694;
const pages = buildOrderRequestSharePagesByCustomer([{key:'first', nameLines: ['A'], wrappedRows: [tall, ...simple]}],
  {maxHeight: MAX_HEIGHT, maxRows: 12, lineHeight: 30});
const rendered = pages.flatMap(page => page.flatMap(group => group.wrappedRows));
assert.deepEqual(rendered.flatMap(row => row.productLines), [...noteLines, ...simple.flatMap(row => row.productLines)]);
assert.equal(rendered.flatMap(row => row.quantityLines).length, 56);
for(const page of pages){
  const rows = page.flatMap(group => group.wrappedRows);
  assert.ok(rows.length <= 12);
  assert.ok(rows.reduce((sum,row)=>sum+row.height,0) <= MAX_HEIGHT);
}

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=', 'base64');
assert.equal(await isCompleteOrderRequestPng(new Blob([png], {type:'image/png'}),1,1),true);
assert.equal(await isCompleteOrderRequestPng(new Blob([png], {type:'image/png'}),2,1),false);
assert.equal(await isCompleteOrderRequestPng(new Blob([png.subarray(0,-1)], {type:'image/png'}),1,1),false);
