import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { chromiumLaunchOptions } from '../helpers/chromium-launch-options.mjs';

const baseUrl = process.env.HD_CUSTOMER_DEBT_QA_URL || 'http://127.0.0.1:5384/';
const companyId = 'comp_preview';
const employeeId = 'emp_admin';
const name = 'Khách cùng tên QA';
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const cases = [
  { id: 'qa_debt_link_north', phone: '0900000001', amount: 350000, orderCode: 'HDNORTH1' },
  { id: 'qa_debt_link_south', phone: '0900000002', amount: 820000, orderCode: 'HDSOUTH2' },
];
const customers = Object.fromEntries(cases.map(({ id, phone }) => [id, { id, name, phone, companyId, empId: employeeId, isArchived: false }]));
const orders = Object.fromEntries(cases.map(({ id: customerId, amount, orderCode }) => {
  const id = `qa_order_${orderCode.slice(2)}`;
  return [id, {
    id, companyId, customerId, amount, date, createdAt: `${date}T09:00:00+07:00`,
    reviewStatus: 'approved', isArchived: false,
    items: [{ description: 'Sản phẩm mẫu', quantity: 1, quantityUnit: 'Con', unitPrice: amount, amount }],
  }];
}));
const claims = { uid: employeeId, identityId: employeeId, appUserId: employeeId, companyId, accountType: 'employee', role: 'super_admin', name: 'Quản trị QA' };
const token = 'hd-preview-auth-v1:' + encodeURIComponent(JSON.stringify(claims));
const browser = await chromium.launch(chromiumLaunchOptions());
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({ token, store }) => {
    window.__initial_auth_token = token;
    localStorage.setItem('hd-manager-local-db-v2-clean-preview', JSON.stringify(store));
  }, { token, store: { customers, orders, payments: {} } });
  await page.goto(new URL('/qa-owner', baseUrl).href, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-hd-shell="enterprise"]').waitFor();
  await page.locator('main').getByRole('button', { name: 'Khách hàng', exact: true }).first().click();

  for (const customer of cases) {
    const balance = `${customer.amount.toLocaleString('vi-VN')} đ`;
    await page.locator(`[data-customer-card="true"][data-customer-id="${customer.id}"]`).click();
    const profile = page.locator('.premium-customer-detail');
    await profile.locator('.hd-customer-hero__debt strong').filter({ hasText: balance }).waitFor();
    await profile.getByRole('button', { name: 'Thu nợ', exact: true }).click();

    const debt = page.locator('main[data-hd-module="debt"] [data-debt-screen="detail"]');
    await debt.getByRole('heading', { name, exact: true }).waitFor();
    await debt.getByRole('link', { name: `Gọi ${customer.phone}`, exact: true }).waitFor();
    await debt.locator('.hd-ledger-hero-balance').getByText(balance, { exact: true }).waitFor();
    await debt.getByRole('heading', { name: customer.orderCode, exact: true }).waitFor();
    assert.deepEqual(await debt.locator('.hd-ledger-order h4').allTextContents(), [customer.orderCode]);

    const payment = page.getByRole('dialog', { name: 'Ghi nhận thanh toán', exact: true });
    assert.equal(await payment.count(), 0, 'Clicking Thu nợ in the customer profile should open the ledger detail');
    await debt.getByRole('button', { name: 'Thu nợ tổng', exact: true }).click();
    await payment.getByText(`Còn phải thu ${balance}`, { exact: true }).waitFor();
    await payment.getByRole('button', { name: 'Hủy', exact: true }).click();
    await payment.waitFor({ state: 'hidden' });

    await debt.getByRole('button', { name, exact: true }).click();
    await profile.locator('.hd-customer-hero__debt strong').filter({ hasText: balance }).waitFor();
    await page.locator('.hd-app-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
    await profile.waitFor({ state: 'hidden' });
    console.log(`Customer debt navigation passed: ${customer.id}, ${customer.orderCode}, ${customer.amount} VND.`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
