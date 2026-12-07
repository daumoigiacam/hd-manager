import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { chromiumLaunchOptions } from '../helpers/chromium-launch-options.mjs';

const baseUrl = process.env.HD_MANAGER_VISUAL_QA_URL || 'http://127.0.0.1:5384/';
const outputDir = process.env.HD_MANAGER_VISUAL_QA_OUTPUT || 'test-results/warehouse-dispatch-grouping-visual';
const companyId = 'comp_preview';
const employeeId = 'emp_admin';
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const claims = { uid: employeeId, identityId: employeeId, appUserId: employeeId, companyId, accountType: 'employee', role: 'super_admin', name: 'Quản trị QA' };
const token = 'hd-preview-auth-v1:' + encodeURIComponent(JSON.stringify(claims));
const customers = {
  ly: { id: 'ly', companyId, name: 'Chị Lý Lò', empId: employeeId },
  chien: { id: 'chien', companyId, name: 'Anh Chiến Lò', empId: employeeId },
};
const products = {
  ga: { id: 'ga', companyId, name: 'Lòng Gà', shortName: 'Lòng Gà', unit: 'Bộ', price: 8000 },
  vit: { id: 'vit', companyId, name: 'Lòng Vịt', shortName: 'Lòng Vịt', unit: 'Bộ', price: 9000 },
  gm: { id: 'gm', companyId, name: 'Gà Móc', shortName: 'GM', unit: 'Con', price: 65000 },
};
const slips = [
  { id: 'slip_ly_ga', customerId: 'ly', productId: 'ga', quantity: 670, hour: 12 },
  { id: 'slip_chien', customerId: 'chien', productId: 'gm', quantity: 5, weightKg: 14.3, hour: 11 },
  { id: 'slip_ly_vit', customerId: 'ly', productId: 'vit', quantity: 224, hour: 10, assignedDriverId: 'emp_driver_01' },
  { id: 'slip_ly_gm', customerId: 'ly', productId: 'gm', quantity: 10, weightKg: 12.5, hour: 9 },
];
const store = { customers, products, warehouseDispatches: Object.fromEntries(slips.map(({ hour, ...row }) => [
  row.id, {
    ...row, companyId, date, createdAt: date + 'T' + String(hour).padStart(2, '0') + ':00:00+07:00',
    shipmentId: 'shipment_' + row.id, customerNameSnapshot: customers[row.customerId].name,
    productNameSnapshot: products[row.productId].name, quantityUnit: products[row.productId].unit, isArchived: false,
  },
])), deliveryReports: { report: { id: 'report', companyId, date, dispatchId: 'slip_ly_gm', deliveryStatus: 'delivered' } } };

await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch(chromiumLaunchOptions());
try {
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: width < 600, hasTouch: width < 600 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(({ token, store }) => {
      window.__initial_auth_token = token;
      localStorage.setItem('hd-manager-local-db-v2-clean-preview', JSON.stringify(store));
    }, { token, store });
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Xuất kho', exact: true }).filter({ visible: true }).first().click();
    await page.getByRole('button', { name: 'Danh sách', exact: true }).click();
    const table = page.getByRole('table', { name: 'Danh sách phiếu xuất kho' });
    const rowFor = id => table.locator('tbody tr').filter({ has: page.locator('[title="' + id + '"]') });
    const names = () => table.locator('.hd-dispatch-table__cell-button--customer').allTextContents();
    const rows = () => table.locator('.hd-dispatch-table__reference').evaluateAll(cells => cells.map(cell => cell.title));
    const activateCell = cell => width < 600 ? cell.tap() : cell.click();

    await rowFor('slip_ly_gm').waitFor();
    assert.deepEqual(await names(), ['Chị Lý Lò', 'Anh Chiến Lò']);
    assert.deepEqual(await rows(), ['slip_ly_ga', 'slip_ly_vit', 'slip_ly_gm', 'slip_chien']);
    assert.equal(await table.locator('.hd-dispatch-table__cell--customer svg').count(), 0);
    await rowFor('slip_ly_ga').locator('[data-status="pending"]').waitFor();
    await rowFor('slip_ly_vit').locator('[data-status="pending"]').waitFor();
    await rowFor('slip_ly_gm').locator('[data-status="delivered"]').waitFor();
    assert.ok(await table.evaluate(el => el.scrollWidth <= window.innerWidth));
    await table.screenshot({ path: outputDir + '/groups-' + width + '.png' });

    const search = page.getByRole('searchbox', { name: 'Tìm kiếm phiếu xuất kho trong ngày' });
    await search.fill('Lý Lò Lòng Vịt');
    await page.waitForFunction(() => {
      const refs = [...document.querySelectorAll('#warehouse-dispatch-results .hd-dispatch-table__reference')];
      return refs.length === 1 && refs[0].title === 'slip_ly_vit';
    });
    assert.deepEqual(await names(), ['Chị Lý Lò']);
    await search.clear();
    await rowFor('slip_ly_ga').waitFor();

    const editableSlip = rowFor('slip_ly_vit');
    await activateCell(editableSlip.getByRole('button', { name: /^Đổi khách cho phiếu xuất/ }));
    const customerEditor = page.getByRole('dialog', { name: 'Sửa khách hàng' });
    assert.match(await customerEditor.innerText(), /LÒNG VỊT/i);
    await customerEditor.getByRole('button', { name: 'Hủy', exact: true }).click();

    await activateCell(editableSlip.getByTitle('Bấm để sửa loại hàng'));
    const productEditor = page.getByRole('dialog', { name: 'Sửa loại hàng' });
    assert.equal(await productEditor.getByRole('combobox').inputValue(), 'vit');
    await productEditor.getByRole('button', { name: 'Hủy', exact: true }).click();

    await activateCell(editableSlip.getByTitle('Bấm để sửa số lượng'));
    const quantityEditor = page.getByRole('dialog', { name: 'Sửa số lượng' });
    assert.equal(await quantityEditor.getByRole('spinbutton').inputValue(), '224');
    await quantityEditor.getByRole('spinbutton').fill('230');
    await quantityEditor.getByRole('button', { name: 'Lưu', exact: true }).click();
    await quantityEditor.waitFor({ state: 'hidden' });
    await rowFor('slip_ly_vit').getByText(/^230\s+bộ$/i).waitFor();
    await rowFor('slip_ly_ga').getByText(/^670\s+bộ$/i).waitFor();

    await activateCell(editableSlip.getByTitle('Bấm để sửa từng lần cân'));
    const weightEditor = page.getByRole('dialog', { name: 'Sửa các lần cân' });
    assert.match(await weightEditor.innerText(), /LÒNG VỊT/i);
    await weightEditor.getByLabel('Lần cân 1', { exact: true }).fill('23,4');
    await weightEditor.getByRole('button', { name: 'Cập nhật', exact: true }).click();
    await weightEditor.waitFor({ state: 'hidden' });
    await editableSlip.getByText('23,4 kg', { exact: true }).waitFor();
    await rowFor('slip_ly_gm').getByText('12,5 kg', { exact: true }).waitFor();

    await rowFor('slip_ly_vit').getByRole('button', { name: /^Xóa phiếu xuất/ }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Xóa phiếu xuất' });
    assert.match(await deleteDialog.innerText(), /Lòng Vịt/);
    await deleteDialog.getByRole('button', { name: 'Xóa phiếu', exact: true }).click();
    await rowFor('slip_ly_vit').waitFor({ state: 'detached' });
    assert.deepEqual(await rows(), ['slip_ly_ga', 'slip_ly_gm', 'slip_chien']);
    assert.deepEqual(await names(), ['Chị Lý Lò', 'Anh Chiến Lò']);
    assert.deepEqual(errors, []);
    console.log('Dispatch grouping, search, per-slip status, edit and deletion passed at ' + width + ' px.');
    await page.close();
  }
} finally {
  await browser.close();
}
