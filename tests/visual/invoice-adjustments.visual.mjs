import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { chromiumLaunchOptions } from '../helpers/chromium-launch-options.mjs';
import { readPreviewJournal } from '../../development/hd-manager/application/src/mocks/preview-journal.js';

const baseUrl = process.env.HD_INVOICE_ADJUSTMENT_QA_URL || 'http://127.0.0.1:5394/';
const output = 'test-results/invoice-adjustments';
const companyId = 'comp_preview';
const customerId = 'qa-invoice-adjustment';
const customerName = 'Dũng Bình Phước';
const orderId = 'qa_invoice_2178e7';
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const storageKey = 'hd-manager-local-db-v2-clean-preview';
const token = 'hd-preview-auth-v1:' + encodeURIComponent(JSON.stringify({
  uid: 'emp_admin', identityId: 'emp_admin', appUserId: 'emp_admin', companyId, accountType: 'employee', role: 'super_admin', name: 'Quản trị QA',
}));
const first = { productId: 'qa-fat', description: 'Mỡ Gà', quantity: 32, quantityUnit: 'Kg', unitPrice: 24500, amount: 784000 };
const second = { productId: 'qa-chicken', description: 'Gà Móc Sạch', quantity: 47.5, quantityUnit: 'Kg', unitPrice: 54000, amount: 2565000 };
const store = {
  customers: { [customerId]: { id: customerId, companyId, name: customerName, empId: 'emp_admin' } },
  orders: { [orderId]: { id: orderId, companyId, customerId, date: day, amount: 3329000, discount: 20000,
    reviewStatus: 'approved', isArchived: false, items: [first, second] } },
};
const savedProjection = async page => {
  const entries = await page.evaluate(() => Object.entries(localStorage));
  const map = new Map(entries);
  return readPreviewJournal({ getItem: key => map.get(key), key: index => entries[index][0], length: entries.length },
    storageKey, JSON.parse(map.get(storageKey)));
};

await mkdir(output, { recursive: true });
const browser = await chromium.launch(chromiumLaunchOptions());
try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 600 }, { width: 1280, height: 800 }]) {
    const page = await browser.newPage({ viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(({ token, store, storageKey }) => {
      window.__initial_auth_token = token;
      if (!localStorage.getItem(storageKey)) localStorage.setItem(storageKey, JSON.stringify(store));
    }, { token, store, storageKey });
    await page.goto(new URL('/qa-owner', baseUrl).href, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-hd-shell="enterprise"]').waitFor();
    await page.getByRole('button', { name: 'Đơn hàng', exact: true }).filter({ visible: true }).first().click();
    await page.getByRole('button', { name: new RegExp(customerName) }).filter({ visible: true }).first().click();
    const detail = page.locator('.hd-order-detail-layer');
    const checkLayout = async (dialog, name) => {
      await dialog.getByText('#HD2178E7 · ' + customerName, { exact: true }).waitFor();
      const bounds = await dialog.boundingBox();
      assert(bounds.x >= 0 && bounds.x + bounds.width <= viewport.width + 1 && bounds.y >= 0);
      if (viewport.width < 600) assert(Math.abs(bounds.y + bounds.height - viewport.height) <= 1);
      assert(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth + 1));
      await page.screenshot({ path: output + '/' + viewport.width + '-' + name + '.png', animations: 'disabled' });
    };

    await detail.getByRole('button', { name: 'Thêm phí', exact: true }).click();
    const fee = page.getByRole('dialog', { name: 'Thêm phí', exact: true });
    await checkLayout(fee, 'them-phi');
    await fee.getByText('3.329.000 đ', { exact: true }).waitFor();
    await fee.getByRole('button', { name: 'Bốc xếp', exact: true }).click();
    assert.equal(await fee.getByLabel('Tên phí', { exact: true }).inputValue(), 'Bốc xếp');
    await fee.getByRole('button', { name: 'Khác', exact: true }).click();
    assert.equal(await fee.getByLabel('Tên phí', { exact: true }).inputValue(), '');
    assert(await fee.getByLabel('Tên phí', { exact: true }).evaluate(element => document.activeElement === element));
    await fee.getByRole('button', { name: 'Đá lạnh', exact: true }).click();
    await fee.getByLabel('Số tiền', { exact: true }).fill('60001');
    await fee.getByRole('button', { name: 'Chia đôi', exact: true }).click();
    await fee.getByText('30.001 đ', { exact: true }).waitFor();
    await fee.getByText('30.000 đ', { exact: true }).waitFor();
    await fee.getByText('3.359.001 đ', { exact: true }).waitFor();
    await fee.getByRole('button', { name: 'Lưu phí', exact: true }).click();
    await fee.waitFor({ state: 'hidden' });
    const afterFee = await savedProjection(page);
    assert.equal(afterFee.orders[orderId].extraExpenseName, 'Đá lạnh');
    assert.equal(afterFee.orders[orderId].amount, 3359001);
    assert.equal(afterFee.orders[orderId].customerExtraExpense, 30001);
    assert.equal(afterFee.expenses['exp_order_' + orderId].amount, 30000);

    const openReturn = () => detail.getByRole('button', { name: 'Trả hàng', exact: true }).click();
    await openReturn();
    const returns = page.getByRole('dialog', { name: 'Trả hàng', exact: true });
    await checkLayout(returns, 'tra-hang');
    await returns.getByRole('button', { name: 'Lưu trả hàng', exact: true }).click();
    await returns.getByRole('alert').getByText('Vui lòng nhập số con hoặc số kg khách trả.').waitFor();
    await returns.getByRole('button', { name: 'Gà Móc Sạch · 47,5 kg', exact: true }).click();
    await returns.getByLabel('Số kg', { exact: true }).fill('2,5');
    await returns.getByRole('button', { name: 'Thiếu size', exact: true }).click();
    assert.equal(await returns.getByLabel('Lý do trả', { exact: true }).inputValue(), 'Thiếu size');
    await returns.getByRole('button', { name: 'Lưu trả hàng', exact: true }).click();
    await returns.waitFor({ state: 'hidden' });
    const [pending] = (await savedProjection(page)).orders[orderId].returnGoods;
    assert.equal(pending.status, 'pending_pickup');
    assert.equal(pending.productId, second.productId);
    assert.equal(pending.orderItemIndex, 1);
    assert.equal(pending.productSummary, second.description);
    assert.equal(pending.weightKg, 2.5);

    await openReturn();
    await returns.getByLabel('Số con', { exact: true }).fill('1');
    await returns.getByRole('button', { name: 'Hàng không đạt', exact: true }).click();
    await returns.getByRole('radio', { name: /Giảm giá/ }).check();
    await returns.getByLabel('Số tiền giảm giá').fill('20000');
    await returns.getByRole('button', { name: 'Lưu trả hàng', exact: true }).click();
    await returns.waitFor({ state: 'hidden' });
    const afterReturn = (await savedProjection(page)).orders[orderId];
    assert.equal(afterReturn.amount, 3339001);
    assert.equal(afterReturn.returnGoods[1].productId, first.productId);
    assert.equal(afterReturn.returnGoods[1].discountAmount, 20000);
    assert.equal(afterReturn.returnGoods.length, 2);

    await detail.getByRole('button', { name: 'Sửa phí', exact: true }).click();
    assert.equal(await fee.getByLabel('Số tiền', { exact: true }).inputValue(), '60.001');
    await fee.getByRole('button', { name: 'Xóa phí khỏi đơn', exact: true }).click();
    await fee.waitFor({ state: 'hidden' });
    const afterRemove = await savedProjection(page);
    assert.equal(afterRemove.orders[orderId].amount, 3309000);
    assert.equal(afterRemove.expenses['exp_order_' + orderId].isArchived, true);

    assert.deepEqual(errors, []);
    console.log('Invoice adjustment sheets and exact saved amounts passed at ' + viewport.width + ' px.');
    await page.close();
  }
} finally {
  await browser.close();
}
