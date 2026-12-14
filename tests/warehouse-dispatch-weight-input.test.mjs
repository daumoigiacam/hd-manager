import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import {
  WAREHOUSE_WEIGHT_ENTRY_ROW_SIZE,
  ensureWarehouseWeightEntryRows,
  getWarehouseWeightEntryTotal,
  normalizeWarehouseWeightEntries,
  resolveWarehouseWeightEntryChange,
  sanitizeWarehouseWeightEntryValue,
  updateWarehouseWeightEntryRows
} from '../src/utils/warehouseWeightEntries.js';
import { buildWarehouseDispatchProductOptions } from '../src/utils/warehouseDispatchProductOptions.js';

const test = (name, callback) => {
  callback();
  console.log(`PASS ${name}`);
};

test('giữ nguyên chuỗi kg khi nhập tuần tự', () => {
  let value = '';
  for (const character of '12.5') {
    value = sanitizeWarehouseWeightEntryValue(`${value}${character}`);
  }
  assert.equal(value, '12.5');
});

test('hỗ trợ dấu phẩy và chỉ giữ một dấu thập phân', () => {
  assert.equal(sanitizeWarehouseWeightEntryValue('12,5'), '12,5');
  assert.equal(sanitizeWarehouseWeightEntryValue('12,5kg'), '12,5');
  assert.equal(sanitizeWarehouseWeightEntryValue('12,5.7'), '12,57');
});

test('chan chuoi IME bi phat lai tren Android WebView', () => {
  assert.equal(resolveWarehouseWeightEntryChange('12.5', '12.512.5'), '12.5');
  assert.equal(resolveWarehouseWeightEntryChange('12', '1212'), '12');
  assert.equal(resolveWarehouseWeightEntryChange('1', '11'), '11');
  assert.equal(resolveWarehouseWeightEntryChange('121', '1212'), '1212');
});

test('chuẩn hóa và cộng đúng các lần cân', () => {
  assert.deepEqual(normalizeWarehouseWeightEntries(['12.5', '10,25', '', '0']), [12.5, 10.25]);
  assert.equal(getWarehouseWeightEntryTotal(['12.5', '10,25']), 22.75);
  assert.equal(getWarehouseWeightEntryTotal(['10', '13', '30', '', '']), 53);
});

test('mỗi hàng có đúng năm ô và chỉ thêm hàng khi hàng cuối đầy', () => {
  assert.equal(WAREHOUSE_WEIGHT_ENTRY_ROW_SIZE, 5);
  assert.equal(ensureWarehouseWeightEntryRows(['12']).length, 5);
  assert.equal(ensureWarehouseWeightEntryRows(['1', '2', '3', '4', '5'], true).length, 10);
  assert.equal(ensureWarehouseWeightEntryRows(['1', '2', '', '4', '5'], true).length, 5);
  let entries = ensureWarehouseWeightEntryRows([]);
  entries = updateWarehouseWeightEntryRows(entries, 4, '5', true);
  assert.equal(entries.length, 5);
  for (let index = 0; index < 4; index++) entries = updateWarehouseWeightEntryRows(entries, index, String(index + 1), true);
  assert.equal(entries.length, 10);
  for (let index = 5; index < 10; index++) entries = updateWarehouseWeightEntryRows(entries, index, String(index + 1), true);
  assert.equal(entries.length, 15);
  entries = updateWarehouseWeightEntryRows(entries, 10, '11,4', true);
  assert.equal(getWarehouseWeightEntryTotal(entries), 66.4);
});

test('xử lý chuỗi nhập nằm xa dưới ngưỡng 16 ms', () => {
  const iterations = 50000;
  const startedAt = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    sanitizeWarehouseWeightEntryValue(`${index % 999},${index % 100}`);
  }
  const elapsedMs = performance.now() - startedAt;
  const averageMs = elapsedMs / iterations;
  assert.ok(averageMs < 0.05, `Trung bình ${averageMs.toFixed(4)} ms/lần`);
  console.log(`INFO sanitize average ${averageMs.toFixed(4)} ms/input`);
});

test('toan bo chuyen doi state cua mot ky tu nam duoi 16 ms', () => {
  const iterations = 50000;
  let entries = ensureWarehouseWeightEntryRows([]);
  const startedAt = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    entries = updateWarehouseWeightEntryRows(entries, 0, `${index % 999},5`);
  }
  const elapsedMs = performance.now() - startedAt;
  const averageMs = elapsedMs / iterations;
  assert.ok(averageMs < 0.05, `Trung binh ${averageMs.toFixed(4)} ms/lan`);
  console.log(`INFO full input transition average ${averageMs.toFixed(4)} ms/input`);
});

test('khach chua co don dat duoc chon loai hang trong danh muc dang hoat dong', () => {
  const orderedProduct = { id: 'ordered', name: 'Hang da dat' };
  const fixedProduct = { id: 'fixed', name: 'Hang co dinh' };
  const catalogProduct = { id: 'catalog', name: 'Hang trong danh muc' };
  const archivedProduct = { id: 'archived', name: 'Hang da luu tru', isArchived: true };
  const options = buildWarehouseDispatchProductOptions({
    orderedProducts: [orderedProduct],
    fixedProducts: [fixedProduct, orderedProduct],
    catalogProducts: [catalogProduct, archivedProduct, fixedProduct],
    canBrowseCatalog: false,
    canCreateWithoutOrderRequest: true,
  });

  assert.deepEqual(options.map(product => product.id), ['ordered', 'fixed', 'catalog']);
});

test('danh muc chi mo khi co quyen duyet danh muc hoac tao phieu ngoai don', () => {
  const orderedProduct = { id: 'ordered', name: 'Hang da dat' };
  const catalogProduct = { id: 'catalog', name: 'Hang trong danh muc' };
  const withManualBrowse = buildWarehouseDispatchProductOptions({
    orderedProducts: [orderedProduct],
    catalogProducts: [catalogProduct],
    canBrowseCatalog: true,
    canCreateWithoutOrderRequest: false,
  });
  const withCreateOutsidePermission = buildWarehouseDispatchProductOptions({
    orderedProducts: [orderedProduct],
    catalogProducts: [catalogProduct],
    canBrowseCatalog: false,
    canCreateWithoutOrderRequest: true,
  });
  const withoutPermission = buildWarehouseDispatchProductOptions({
    orderedProducts: [],
    catalogProducts: [catalogProduct],
    canBrowseCatalog: false,
    canCreateWithoutOrderRequest: false,
  });

  assert.deepEqual(withManualBrowse.map(product => product.id), ['ordered', 'catalog']);
  assert.deepEqual(withCreateOutsidePermission.map(product => product.id), ['ordered', 'catalog']);
  assert.deepEqual(withoutPermission, []);
});

const appSource = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
const moduleStart = appSource.indexOf('function WarehouseDispatchView');
assert.ok(moduleStart >= 0);
assert.match(appSource, /import WarehouseWeightEntriesModal from/);
const modalSource = await readFile(new URL('../src/features/warehouse/WarehouseWeightEntriesModal.jsx', import.meta.url), 'utf8');
const moduleEnd = appSource.indexOf('const OrderRequestSelectableProductCard', moduleStart);
const warehouseViewSource = appSource.slice(moduleStart, moduleEnd);
const tableSource = await readFile(new URL('../src/features/warehouse/DispatchTableBody.jsx', import.meta.url), 'utf8');
const warehouseModuleSource = `${warehouseViewSource}\n${tableSource}`;

test('editor kg dùng state cục bộ và không cập nhật màn hình cha khi gõ', () => {
  assert.match(modalSource, /const \[entries, setEntries\] = useState/);
  assert.doesNotMatch(modalSource, /setDispatchDraft|setDispatchListWeightEditor/);
});

test('không tự chuyển ô trong lúc IME composition', () => {
  assert.match(modalSource, /nativeEvent\?\.isComposing/);
  assert.match(modalSource, /onCompositionStart/);
  assert.match(modalSource, /onCompositionEnd/);
  assert.doesNotMatch(appSource, /shouldAutoAdvanceWeightEntry|weightEntryAutoAdvanceTimerRef/);
});

test('chỉ lưu dữ liệu sau thao tác xác nhận', () => {
  const changeHandlerStart = modalSource.indexOf('const handleEntryChange');
  const keyHandlerStart = modalSource.indexOf('const handleEntryKeyDown');
  const changeHandlerSource = modalSource.slice(changeHandlerStart, keyHandlerStart);
  assert.equal((changeHandlerSource.match(/setEntries\(/g) || []).length, 1);
  assert.doesNotMatch(changeHandlerSource, /Firestore|saveDataDocument|onEditWarehouseDispatch|fetch\(/);
});

test('danh sách phiếu xuất mở đúng editor theo từng ô', () => {
  assert.match(warehouseViewSource, /<DispatchTableBody/);
  assert.match(warehouseViewSource, /openDispatchCellEditor=\{openDispatchCellEditor\}/);
  assert.match(warehouseViewSource, /openDispatchListWeightEditor=\{openDispatchListWeightEditor\}/);
  assert.match(warehouseModuleSource, /openDispatchCellEditor\(row, 'assignedDriverId', event\)/);
  assert.match(warehouseModuleSource, /openDispatchCellEditor\(row, 'customerId', event\)/);
  assert.match(warehouseModuleSource, /openDispatchCellEditor\(row, 'productId', event\)/);
  assert.match(warehouseModuleSource, /openDispatchCellEditor\(row, 'pieceCount', event\)/);
  assert.match(warehouseModuleSource, /openDispatchListWeightEditor\(row, event\)/);
  assert.match(tableSource, /onClick=\{\(\) => onRequestDelete\(row\)\}/);
  assert.match(warehouseViewSource, /onRequestDelete=\{openDispatchDelete\}/);
  assert.match(warehouseViewSource, /onDelete=\{confirmDispatchDelete\}/);
});

test('ô người giao thuộc đúng từng dòng phiếu xuất của khách hàng', () => {
  assert.doesNotMatch(warehouseModuleSource, /<td rowSpan=\{driverCellRowSpan\}[^>]*bg-sky-50/);
  assert.match(warehouseModuleSource, /aria-label=\{`Sửa người giao phiếu xuất \$\{reference\} của \$\{group\.customerName\} · \$\{deliveryLabel\}`\}/);
  assert.match(warehouseModuleSource, /<span className="hd-dispatch-table__driver-name">\{row\.assignedDriverName\}<\/span>/);
});

test('sửa ô kg giữ từng lần cân và tự cộng lại tổng', () => {
  assert.match(warehouseViewSource, /mode="edit"\s+initialEntries=\{dispatchListWeightEditor\.initialEntries\}\s+appendEmptyRowWhenFull/);
  assert.match(warehouseModuleSource, /initialEntries: ensureWarehouseWeightEntryRows\(editableWeightEntries\.map/);
  assert.match(warehouseModuleSource, /const nextSourceWeight = getWarehouseWeightEntryTotal\(normalizedEntries\)/);
  assert.match(warehouseModuleSource, /weightEntries: normalizedEntries/);
  assert.doesNotMatch(warehouseModuleSource, /weightEntries: nextValue === '' \? \[\] : \[nextValue\]/);
});

test('picker loai hang dung danh muc du phong khi khach chua co don dat', () => {
  assert.match(warehouseModuleSource, /buildWarehouseDispatchProductOptions\(\{/);
  assert.match(appSource, /canManualSearchDispatchProduct=\{canRoleAction\('warehouse_dispatch', 'manual_search_dispatch_product'\)\}/);
  assert.match(warehouseModuleSource, /canBrowseCatalog: canBrowseDispatchCatalog/);
  assert.match(warehouseModuleSource, /canCreateWithoutOrderRequest: canCreateDispatchWithoutOrderRequest/);
  assert.doesNotMatch(warehouseModuleSource, /hasOrderRequest:/);
});

test('mo picker loai hang hien don khach da dat truoc va danh muc ben duoi', () => {
  assert.match(warehouseModuleSource, /dispatchProductSearchEdited\s*\?\s*normalizeLookupText\(dispatchDraft\.productSearch\s*\|\|\s*''\)\s*:\s*''/);
  assert.match(warehouseModuleSource, /setDispatchProductSearchEdited\(true\)/);
  assert.match(warehouseModuleSource, /setDispatchProductSearchEdited\(false\)/);
  assert.match(warehouseModuleSource, /filteredOrderedDispatchProducts/);
  assert.match(warehouseModuleSource, /filteredOtherDispatchProducts/);
  assert.match(warehouseModuleSource, /Khách đã đặt/);
  assert.match(warehouseModuleSource, /Tất cả loại hàng/);
});

test('tim kiem xuat kho nhap truc tiep khong mo bang rieng', () => {
  assert.match(warehouseModuleSource, /className="hd-dispatch-list-toolbar"/);
  assert.doesNotMatch(warehouseModuleSource, /DS xuất kho - Ngày|dispatchSummary\.totalCustomers/);
  assert.match(warehouseModuleSource, /className="hd-dispatch-search-field"/);
  assert.match(warehouseModuleSource, /aria-label="Tìm kiếm phiếu xuất kho trong ngày"/);
  assert.doesNotMatch(warehouseModuleSource, /isDispatchListSearchOpen|dispatchListSearchInputRef/);
  assert.match(warehouseModuleSource, /usePreparedSearch\(compactEditableDispatchRows, getDispatchListSearchFields, dispatchListSearch\)/);
});

console.log('Warehouse dispatch weight input regression suite passed.');

test('shortage expansion uses a compact accessible arrow without stacked spacing', () => {
  const listSource = readFileSync(new URL('../src/features/warehouse/DispatchShortageList.jsx', import.meta.url), 'utf8');
  assert.match(listSource, /aria-expanded=\{expanded\}/);
  assert.match(listSource, /expanded \? <ChevronUp size=\{16\}/);
  assert.doesNotMatch(warehouseModuleSource, /premium-dispatch-module space-y-4/);
  assert.match(warehouseModuleSource, /setShowAllDispatchShortageCustomers\(previous => !previous\)/);
});

test('dispatch success banners are removed but failures remain visible', () => {
  assert.doesNotMatch(warehouseModuleSource, /setDispatchStatus|\[dispatchStatus,/);
  assert.match(warehouseModuleSource, /dispatchActionError && <div role="alert"/);
  assert.match(warehouseModuleSource, /error=\{dispatchError\}/);
  const actionsSource = readFileSync(new URL('../src/features/warehouse/DispatchFormActions.jsx', import.meta.url), 'utf8');
  assert.match(actionsSource, /error && <div role="alert"/);
  const submitSource = readFileSync(new URL('../src/features/warehouse/submitDispatchForm.js', import.meta.url), 'utf8');
  assert.match(warehouseModuleSource, /submitDispatchForm\(event,/);
  assert.match(submitSource, /await onAddWarehouseDispatch\(employee.id,/);
});
