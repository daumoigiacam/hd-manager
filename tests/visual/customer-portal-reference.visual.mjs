import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { chromiumLaunchOptions } from '../helpers/chromium-launch-options.mjs';

const root = fileURLToPath(new URL('../../development/hd-manager/application', import.meta.url));
const output = fileURLToPath(new URL('../../test-results/customer-portal-reference/', import.meta.url));
await mkdir(output, { recursive: true });
process.env.VITE_DATA_MODE = 'preview';
const server = await createServer({
  root,
  configFile: root + '/vite.config.js',
  logLevel: 'warn',
  server: { host: '127.0.0.1', port: 5397 },
  resolve: { alias: { '@hd/identity-center': fileURLToPath(new URL('../helpers/customer-bootstrap-ui-transport.mjs', import.meta.url)) } },
});
await server.listen();
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const companyId = 'comp_preview';
const customerId = 'c_preview_01';
const scoped = { companyId, customerId };
const customer = { id: customerId, ...scoped, name: 'Khách thử Bảng Lò', phone: '0901000000',
  address: 'Địa chỉ kiểm thử', empId: 'emp_sales_01', customerProductIds: ['duck', 'chicken'], debtLimit: 80000000 };
const products = [{ id: 'duck', companyId, name: 'Vịt móc', shortName: 'VM', unit: 'Kg', price: 52000 },
  { id: 'chicken', companyId, name: 'Gà móc', shortName: 'GM', unit: 'Kg', price: 68000 }];
const now = new Date().toISOString();
const date = now.slice(0, 10);
const purchase = { productId: 'duck', productName: 'Vịt móc', quantity: 12, unit: 'Kg', unitPrice: 52000, lineTotal: 624000 };
const fixture = { __replaceSeed: true,
  customers: { [customerId]: customer }, products: Object.fromEntries(products.map(product => [product.id, product])),
  orders: { 'qa-invoice': { id: 'qa-invoice', ...scoped, code: 'HDFIXTURE', amount: 624000, date, createdAt: now,
    orderRequestId: 'qa-request', items: [purchase] } },
  orderRequests: { 'qa-request': { id: 'qa-request', ...scoped, code: 'HDREQUEST', status: 'converted', date, createdAt: now, items: [purchase] } },
  warehouseDispatches: { 'qa-dispatch': { id: 'qa-dispatch', ...scoped, orderRequestId: 'qa-request',
    assignedDriverId: 'emp_driver_01', deliveredAt: now, weightKg: 12, date } },
  notifications: { 'qa-event': { id: 'qa-event', ...scoped, type: 'order', title: 'Đơn thử đã lên', message: 'Mặt hàng đã được chuẩn bị', createdAt: now } },
};
const claims = { uid: 'customer-fixture', identityId: 'customer-fixture', appUserId: 'account-fixture',
  customerId, companyId, accountType: 'customer', role: 'customer' };
const token = 'hd-preview-auth-v1:' + encodeURIComponent(JSON.stringify(claims));
const browser = await chromium.launch(chromiumLaunchOptions());
try {
  for (const viewport of [{ width: 320, height: 667 }, { width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(14000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', event => { if (event.type() === 'error') console.error(event.text().slice(0, 350)); });
    await context.route('**/*', async route => {
      if (route.request().url() === origin + '/fixture/customer-bootstrap') return route.fulfill({ json: {
        success: true, company: { id: companyId, name: 'HD thử nghiệm' }, customer,
        customerAccount: { id: 'account-fixture', customerId, companyId }, products, rewardCatalog: [], promotions: [],
      } });
      if (route.request().url().startsWith(origin + '/')) return route.continue();
      return route.abort();
    });
    await page.addInitScript(({ token, fixture }) => {
      window.__initial_auth_token = token;
      if (!localStorage.getItem('hd-manager-local-db-v2-clean-preview')) {
        localStorage.setItem('hd-manager-local-db-v2-clean-preview', JSON.stringify(fixture));
      }
    }, { token, fixture });
    const main = page.locator('.cp-main');
    const nav = page.getByRole('navigation', { name: 'Tài khoản khách hàng' });
    const choose = label => nav.getByRole('button', { name: label }).click();
    const screenshot = name => page.screenshot({ path: output + viewport.width + '-' + name + '.png' });
    try {
      await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await main.getByText(customer.name).waitFor({ timeout: 45000 });
      await main.getByText('Giá hôm nay').waitFor();
      assert.equal(await nav.getByRole('button').count(), 5);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const footer = await nav.boundingBox();
      assert.ok(footer && footer.y + footer.height <= viewport.height + 1, JSON.stringify(footer));
      await screenshot('home');
      await choose('Đặt hàng');
      await main.getByRole('button', { name: 'Thêm Vịt móc', exact: true }).click();
      await main.getByRole('button', { name: /Xem lại đơn/ }).click();
      await main.getByRole('heading', { name: 'Xem lại đơn' }).waitFor();
      await main.getByRole('button', { name: 'Tăng số lượng Vịt móc' }).click();
      assert.equal(await main.getByRole('spinbutton', { name: 'Số lượng Vịt móc' }).inputValue(), '2');
      await main.getByRole('button', { name: 'Ngày mai' }).click();
      await screenshot('review');
      await choose('Đơn hàng');
      await main.getByText('HDFIXTURE', { exact: false }).first().waitFor();
      await screenshot('orders');
      await main.getByRole('button', { name: /HDFIXTURE/ }).first().click();
      const detail = page.getByRole('dialog', { name: /Chi tiết/ });
      await detail.waitFor();
      if (viewport.width === 390) {
        await detail.getByRole('button', { name: 'Xác nhận', exact: false }).first().click();
        await detail.getByRole('button', { name: 'Ký nhận hàng' }).click();
        const confirmation = page.getByRole('dialog', { name: 'Xác nhận đã nhận hàng' });
        const bounds = await confirmation.locator('canvas').boundingBox();
        await page.mouse.move(bounds.x + 20, bounds.y + 22);
        await page.mouse.down();
        await page.mouse.move(bounds.x + 93, bounds.y + 41, { steps: 5 });
        await page.mouse.up();
        await confirmation.getByLabel('Tên người nhận').fill('Người nhận kiểm thử');
        await confirmation.getByRole('checkbox').check();
        await confirmation.getByRole('button', { name: 'Ký & xác nhận' }).click();
        await confirmation.waitFor({ state: 'hidden' });
        await detail.getByRole('button', { name: 'Phiếu giao nhận' }).click();
        const receipt = page.getByRole('dialog', { name: 'Phiếu giao nhận' });
        await receipt.getByText('Người nhận kiểm thử').waitFor();
        await receipt.getByRole('img', { name: 'Chữ ký người nhận' }).waitFor();
        await screenshot('receipt');
        await page.pdf({ path: output + 'receipt.pdf', format: 'A4' });
        await receipt.getByRole('button', { name: 'Đóng' }).click();
      }
      await page.getByRole('button', { name: 'Quay lại danh sách đơn hàng' }).click();
      await main.getByRole('button', { name: 'Tìm đơn' }).click();
      await main.getByRole('textbox', { name: /Tìm theo mã/ }).fill('hdfixture');
      assert.equal(await main.getByRole('button', { name: /HDFIXTURE/ }).count(), 1);
      await main.getByRole('button', { name: /Sao kê/ }).click();
      const statement = page.getByRole('dialog', { name: 'Sao kê đơn hàng' });
      await statement.waitFor();
      assert.match(await statement.locator('[data-cp-statement]').innerText(), /Còn nợ\s+624\.000 đ/);
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Tải Excel' }).click();
      assert.match((await download).suggestedFilename(), /sao-ke-don-hang-.*\.xlsx$/);
      await page.getByRole('button', { name: 'Tải PDF' }).click();
      await main.getByRole('button', { name: 'In / Lưu PDF' }).waitFor();
      if (viewport.width === 390) await page.pdf({ path: output + 'statement.pdf', format: 'A4' });
      await choose('Tích điểm');
      await main.getByRole('heading', { name: 'Tích điểm' }).waitFor();
      await screenshot('points');
      await choose('Tài khoản');
      await main.getByRole('heading', { name: 'Tài khoản' }).waitFor();
      await screenshot('account');
      await main.getByRole('button', { name: /Đơn định kỳ/ }).click();
      await main.getByLabel('Mặt hàng').selectOption('chicken');
      await main.getByRole('button', { name: 'Dùng mẫu đặt hàng' }).click();
      await main.getByRole('heading', { name: 'Xem lại đơn' }).waitFor();
      await main.getByText('Gà móc', { exact: true }).first().waitFor();
      await choose('Tài khoản');
      await main.getByRole('button', { name: 'Thông báo đơn hàng' }).click();
      await main.getByRole('switch', { name: /Đơn được lên/ }).click();
      assert.equal(await main.getByRole('switch', { name: /Đơn được lên/ }).isChecked(), false);
      assert.deepEqual(errors, []);
      console.log('PASS customer portal ' + viewport.width);
    } catch (error) {
      await screenshot('failure').catch(() => {});
      console.error(errors, (await page.locator('body').innerText()).slice(0, 1800));
      throw error;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
