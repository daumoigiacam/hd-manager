import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import { chromiumLaunchOptions } from '../helpers/chromium-launch-options.mjs';

const url = new URL(process.env.HD_CONTRAST_URL || 'http://127.0.0.1:5485/');
const output = process.env.HD_CONTRAST_OUTPUT || 'test-results/text-contrast';
const widths = (process.env.HD_CONTRAST_WIDTHS || '390,1366').split(',').map(Number);
const companyId = 'comp_preview';
const token = claims => 'hd-preview-auth-v1:' + encodeURIComponent(JSON.stringify({ companyId, ...claims }));
const employee = { uid: 'emp_admin', identityId: 'emp_admin', appUserId: 'emp_admin', accountType: 'employee', role: 'super_admin', name: 'Quản trị Demo', platformAdmin: true };
const customer = { uid: 'c_preview_01', identityId: 'c_preview_01', appUserId: 'c_preview_01', customerId: 'c_preview_01', accountType: 'customer', role: 'customer', name: 'Cửa hàng Lan Anh' };
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const orderLine = { productId: 'prod_preview_01', description: 'Nước giặt HD', quantity: 2, quantityUnit: 'Can', pricingUnit: 'Can', unitPrice: 285000, amount: 570000 };
const order = { companyId, customerId: customer.customerId, customerNameSnapshot: customer.name, empId: 'emp_sales_01',
  salesEmpId: 'emp_sales_01', date: today, createdAt: today + 'T08:00:00+07:00', isArchived: false,
  items: [orderLine], totalQuantity: 2, totalAmount: 570000, amount: 570000 };
const store = {
  orderRequests: { qa_requested: { id: 'qa_requested', ...order } },
  orders: { qa_invoiced: { id: 'qa_invoiced', ...order } },
  warehouseDispatches: { qa_dispatch: { id: 'qa_dispatch', ...order, productId: 'prod_preview_01', productNameSnapshot: 'Nước giặt HD',
    quantity: 2, quantityUnit: 'Can', weightKg: 30.4, weightEntries: [15.4, 15], assignedDriverId: 'emp_driver_01' } }
};

const surfaces = [];
const missing = [];
const cutoff = 4.5;
const saveReport = () => writeFile(output + '/contrast.json', JSON.stringify({ cutoff, surfaces, missing }, null, 2));
const paint = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

function luminance(rgb) {
  return rgb.slice(0, 3).reduce((total, value, index) => {
    const v = value / 255;
    return total + [0.2126, 0.7152, 0.0722][index] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  }, 0);
}

async function probe(page, name) {
  await paint(page);
  const foregrounds = await page.evaluate(() => {
    const result = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const colorCache = new Map();
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const channels = value => {
      if (!colorCache.has(value)) {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = value;
        context.fillRect(0, 0, 1, 1);
        colorCache.set(value, Array.from(context.getImageData(0, 0, 1, 1).data));
      }
      return colorCache.get(value);
    };

    function add(el, text, bounds, pseudo = null) {
      if (!el || !text.trim() || el.closest('style, script, [inert], [aria-hidden="true"], [disabled], [aria-disabled="true"]')) return;
      const style = getComputedStyle(el, pseudo);
      if (style.visibility !== 'visible' || style.backgroundClip === 'text') return;
      let opacity = pseudo ? Number(style.opacity) : 1;
      for (let ancestor = el; ancestor; ancestor = ancestor.parentElement) opacity *= Number(getComputedStyle(ancestor).opacity);
      if (opacity <= .02) return;
      const svg = el instanceof SVGElement;
      const rgb = channels(svg ? style.fill : (style.webkitTextFillColor || style.color));
      const alpha = rgb[3] * opacity / 255;
      const points = [];
      // Use the actual text rectangle so gradient and pseudo-element paints are sampled under the words.
      for (const rect of bounds) {
        const y = Math.floor(rect.top + rect.height / 2);
        if (rect.width < 2 || rect.height < 2 || y < 0 || y >= innerHeight) continue;
        for (const fraction of [.25, .5, .75]) {
          const x = Math.floor(rect.left + rect.width * fraction);
          if (x < 0 || x >= innerWidth) continue;
          const hit = document.elementFromPoint(x, y);
          if (hit && el.contains(hit)) points.push([x, y]);
        }
      }
      if (!points.length) return;
      const owner = el.classList.length ? el : el.parentElement;
      result.push({ text: text.trim().replace(/\s+/g, ' ').slice(0, 80), tag: el.localName,
        selector: Array.from(owner?.classList || []).filter(key => !/^(w-|p-|m-|flex|grid|gap-|rounded)/.test(key)).slice(0, 6).join(' '),
        rgb, alpha, points });
    }

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      add(node.parentElement, node.textContent, Array.from(range.getClientRects()));
    }
    for (const el of document.querySelectorAll('input:not([type=hidden]), textarea')) {
      if (el.value && !['password', 'checkbox', 'radio', 'file'].includes(el.type)) add(el, el.value, [el.getBoundingClientRect()]);
      if (el.matches(':placeholder-shown')) add(el, el.placeholder, [el.getBoundingClientRect()], '::placeholder');
    }
    return result;
  });

  const hideText = await page.addStyleTag({ content:
    '* { -webkit-text-fill-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; }' +
    'input::placeholder, textarea::placeholder { -webkit-text-fill-color: transparent !important; } svg text { fill: transparent !important; }'
  });
  let pixels;
  try {
    await paint(page);
    pixels = PNG.sync.read(await page.screenshot({ scale: 'css' }));
  } finally {
    await hideText.evaluate(element => element.remove());
  }

  const failures = [];
  for (const { rgb, alpha, points, ...label } of foregrounds) {
    const samples = points.map(([x, y]) => {
      const start = (pixels.width * y + x) * 4;
      const background = Array.from(pixels.data.subarray(start, start + 3));
      const foreground = rgb.slice(0, 3).map((value, index) => alpha * value + (1 - alpha) * background[index]);
      const levels = [luminance(background), luminance(foreground)].sort((a, b) => a - b);
      return { ratio: (levels[1] + .05) / (levels[0] + .05), background };
    }).sort((a, b) => a.ratio - b.ratio);
    // A median sample avoids edges of glyphs, borders and decorative lines.
    const sample = samples[Math.floor(samples.length / 2)];
    if (sample.ratio < cutoff) failures.push({ ...label, rgb, alpha, background: sample.background, ratio: Number(sample.ratio.toFixed(2)) });
  }
  surfaces.push({ width: page.viewportSize().width, name, measured: foregrounds.length, failures });
  console.log(page.viewportSize().width, name, foregrounds.length, failures.length);
  await saveReport();
  if (process.env.HD_CONTRAST_SCREENSHOTS === '1' && page.viewportSize().width === 390) {
    const file = surfaces.length + '-' + name.toLowerCase().replace(/[^\p{L}\d]+/gu, '-');
    await page.screenshot({ path: output + '/' + file + '.png', animations: 'disabled' });
  }
}

const modules = [
  ['Khách hàng'], ['Đơn hàng'], ['Xuất kho'], ['Nhập Xuất Tồn', 'Nhập hàng', 'Nhập kho'],
  ['Đơn đặt', 'Lên đơn đặt hàng'], ['Giao hàng', 'Báo cáo giao hàng'], ['Thu / Chi', 'Thu chi'],
  ['Nhân sự'], ['Sổ nợ'], ['Ngân hàng'], ['Giá cả'], ['Tài sản', 'Quản lý tài sản'],
  ['Chấm công'], ['Bảng lương'], ['Đánh giá'], ['Sản phẩm', 'Kho sản phẩm'], ['Báo giá', 'Báo giá hàng loạt'],
  ['Tin nhắn'], ['Cài đặt'], ['Vai trò'], ['Gói dịch vụ', 'Gói cước'], ['Điều hành']
];

const visit = async (page, basename, name = '', timeout = 20000) => {
  await page.goto(new URL(name, url).href, { waitUntil: 'commit', timeout: 15000 });
  await page.locator(basename).first().waitFor({ timeout });
};

function button(page, names) {
  const options = names.map(name => page.getByRole('button', { name, exact: true }));
  return options.reduce((all, option) => all.or(option)).filter({ visible: true }).first();
}

async function openView(page, name, trigger, ready) {
  if (!await trigger.isVisible()) return false;
  try {
    await trigger.click({ timeout: 3500 });
    await ready.first().waitFor({ timeout: 4500 });
    await snapshot(page, name);
    return true;
  } catch (error) {
    missing.push({ width: page.viewportSize().width, name, error: error.message.split('\n')[0] });
    return false;
  }
}

async function snapshot(page, name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const animations = document.getAnimations().filter(animation =>
      animation.playState === 'running' && Number.isFinite(animation.effect?.getComputedTiming().endTime));
    await Promise.race([Promise.allSettled(animations.map(animation => animation.finished)), new Promise(resolve => setTimeout(resolve, 750))]);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await probe(page, name);
  const scroll = page.locator('.hd-app-content, .customer-portal-main').filter({ visible: true }).first();
  if (await scroll.count() && await scroll.evaluate(el => {
    if (el.scrollHeight <= el.clientHeight + 40) return false;
    el.scrollTop = el.clientHeight * .8;
    return el.scrollTop > 0;
  })) {
    await probe(page, name + ' · Cuộn');
    await scroll.evaluate(el => { el.scrollTop = 0; });
  }
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch(chromiumLaunchOptions());
try {
  for (const width of widths) {
    const setup = async (claims = null) => {
      const page = await browser.newPage({ viewport: {width, height: 844}, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      await page.route('**/*', async route => {
        const requestUrl = new URL(route.request().url());
        if (requestUrl.origin === url.origin) return route.continue();
        if (requestUrl.pathname.endsWith('/accountServiceBilling')) {
          const { scope, action } = route.request().postDataJSON() || {};
          const rows = [{ id: companyId, name: 'Công ty HD Preview', ownerName: 'Quản trị Demo', status: 'trial' }];
          if (scope === 'admin' && action === 'list') return route.fulfill({ json: { success: true, rows } });
          const plan = { id: 'standard', name: 'Tiêu chuẩn', monthlyPrice: 149000, includedStaff: 10, includedOrders: 500, features: ['Báo cáo và công nợ'], overStaff: 10000, overOrder: 500 };
          if (scope === 'billing' && action === 'overview') return route.fulfill({ json: { success: true, catalog: [plan],
            subscription: { planId: plan.id, periodEnd: today }, usage: { staffPeak: 4, orders: 15 },
            estimate: { total: 149000 }, customerCount: 7, invoices: [], invoiceProfile: { name: rows[0].name, email: '', address: '', taxCode: '' }
          } });
          return route.fulfill({ json: { success: false, message: 'Chưa có dữ liệu gói dịch vụ.' } });
        }
        return route.abort();
      });
      if (claims) await page.addInitScript(({ value, store }) => {
        window.__initial_auth_token = value;
        localStorage.setItem('hd-manager-local-db-v2-clean-preview', JSON.stringify(store));
      }, { value: token(claims), store });
      return page;
    };
    const page = await setup(employee);
    await visit(page, '.hd-app-shell', '', 60000);
    await snapshot(page, 'Trang chủ');
    const admin = button(page, ['Quản trị tài khoản']);
    await admin.waitFor({ timeout: 12000 }).catch(() => {});
    const adminScreen = page.getByRole('heading', { name: 'Quản trị tài khoản', exact: true });
    await openView(page, 'Quản trị tài khoản', admin, adminScreen);
    if (await adminScreen.isVisible()) await visit(page, '.hd-app-shell');
    const active = () => page.locator('.hd-app-shell').first().getAttribute('data-active-tab');
    const openHome = async () => {
      if (await active() === 'home') return;
      const home = button(page, ['Trang chủ']);
      if (await home.isVisible()) await home.click();
      else await visit(page, '.hd-app-shell');
      await page.waitForFunction(() => document.querySelector('.hd-app-shell')?.dataset.activeTab === 'home', null, { timeout: 12000 });
    };
    for (const names of modules) {
      try {
        await openHome();
        let target = button(page, names);
        if (!await target.isVisible()) {
          await button(page, ['Tất cả', 'Thêm']).click({ timeout: 4500 });
          target = button(page, names);
        }
        const previous = await active();
        await target.click({ timeout: 6500 });
        await page.waitForFunction(previous => document.querySelector('.hd-app-shell')?.dataset.activeTab !== previous, previous, { timeout: 6000 });
        await page.waitForTimeout(240);
        await snapshot(page, names[0]);
        if (names[0] === 'Khách hàng') {
          const card = page.locator('[data-customer-card="true"]').first();
          await card.click({ timeout: 6000 });
          await page.locator('.hd-customer-hero__debt').waitFor({ timeout: 6000 });
          await snapshot(page, 'Hồ sơ khách hàng');
          await button(page, ['Quay lại']).click();
          const filter = button(page, ['Bộ lọc']);
          if (await filter.isVisible()) {
            await filter.click();
            await snapshot(page, 'Bộ lọc khách hàng');
            await page.goBack();
            await page.locator('#hd-customer-filter-sheet').waitFor({ state: 'hidden', timeout: 6000 });
          }
        } else if (names[0] === 'Đơn hàng') {
          const detail = page.getByRole('region', {name: 'Chi tiết hóa đơn'});
          if (await openView(page, 'Chi tiết hóa đơn', page.locator('.hd-order-row button').first(), detail)) {
            for (const name of ['Thêm phí', 'Trả hàng']) {
              const dialog = page.getByRole('dialog', { name });
              if (await openView(page, name, detail.getByRole('button', {name, exact: true}), dialog)) await page.goBack();
            }
          }
          await visit(page, '.hd-app-shell');
        } else if (names[0] === 'Nhân sự') {
          await openView(page, 'Hồ sơ nhân sự', page.getByRole('button', {name: /^Mở hồ sơ/}).first(), page.locator('.personnel-profile, .employee-profile'));
          await visit(page, '.hd-app-shell');
        } else if (names[0] === 'Điều hành') {
          await openView(page, 'Báo cáo · Chi phí', page.locator('.business-report-kpi--expense'), page.locator('.business-report-cost-hero'));
          for (const title of ['Doanh thu', 'Lợi nhuận', 'Công nợ']) {
            const tab = page.getByRole('tab', {name: title, exact: true});
            if (await tab.isVisible()) {
              await tab.click();
              await snapshot(page, 'Báo cáo · ' + title);
            }
          }
        } else if (names[0] === 'Cài đặt') {
          await openView(page, 'Cài đặt · Bảo mật', page.getByRole('button', {name: /Bảo mật tài khoản/}).first(), page.locator('.hs-shell'));
          await visit(page, '.hd-app-shell');
        } else if (names[0] === 'Vai trò') {
          await openView(page, 'Vai trò · Chi tiết nhóm quyền', page.locator('.rp-group-row').first(), page.locator('[data-role-group]'));
        } else if (names[0] === 'Gói dịch vụ') {
          if (await page.locator('.sc-banner').isVisible()) await snapshot(page, 'Gói cước đang dùng');
          await openView(page, 'Chọn gói cước', button(page, ['Đổi gói']), page.locator('.sc-plan-list'));
          await visit(page, '.hd-app-shell');
        } else if (names[0] === 'Xuất kho') {
          await openView(page, 'Xuất kho · Danh sách', button(page, ['Danh sách']), page.getByRole('table', {name: 'Danh sách phiếu xuất kho'}));
          await openView(page, 'Xuất kho · Sửa số kg', page.getByTitle('Bấm để sửa từng lần cân').first(), page.getByRole('dialog', {name: 'Sửa các lần cân'}));
          if (await page.getByRole('dialog', {name: 'Sửa các lần cân'}).isVisible()) await button(page, ['Hủy']).click();
          await openView(page, 'Xuất kho · Lịch sử', button(page, ['Lịch sử']), page.locator('.hd-dispatch-history-summary'));
        } else if (names[0] === 'Sản phẩm') {
          await openView(page, 'Thêm sản phẩm', button(page, ['Thêm sản phẩm']), page.locator('.hd-product-editor-layer'));
          await visit(page, '.hd-app-shell');
        } else if (names[0] === 'Đơn đặt') {
          await openView(page, 'Lên đơn đặt', button(page, ['Lên đơn']), page.locator('.hd-order-request-modal-panel'));
          await visit(page, '.hd-app-shell');
        }
      } catch (error) {
        missing.push({width, name: names[0], error: error.message.split('\n')[0]});
        console.log('Missing:', width, names[0], error.message.split('\n')[0]);
        await visit(page, '.hd-app-shell');
      }
    }
    await page.close();

    for (const [claims, name, selector, path] of [
      [null, 'Đăng nhập', 'input:not([type=hidden])', ''],
      [null, 'Đăng nhập quản trị', '.sc-launch', '?quan-tri=1'],
      [customer, 'Tài khoản khách hàng', '.customer-portal-shell', '']
    ]) {
      const page = await setup(claims);
      try {
        await visit(page, selector, path);
        await snapshot(page, name);
        if (name === 'Đăng nhập') await openView(page, 'Đăng ký', button(page, ['Đăng ký']), page.getByRole('heading', { name: 'Tạo tài khoản' }));
        if (claims) for (const names of [['Đơn hàng'], ['Đặt hàng'], ['Tích điểm'], ['Tài khoản']]) {
          const target = page.locator('.cp-navigation button').filter({ hasText: names[0] }).first();
          if (await target.isVisible()) {
            await target.click();
            await page.waitForTimeout(200);
            await snapshot(page, 'Khách · ' + names[0]);
            if (names[0] === 'Tài khoản') await openView(page, 'Khách · Bảo mật', button(page, ['Bảo mật tài khoản']), page.getByRole('heading', {name: 'Bảo mật tài khoản'}));
          }
        }
      } catch (error) {
        missing.push({ width, name, error: error.message.split('\n')[0] });
      } finally { await page.close(); }
    }
  }
} finally {
  await browser.close();
  await saveReport();
}
assert.ok(surfaces.some(surface => surface.measured > 0), 'No measurable text');
if (process.env.HD_CONTRAST_STRICT === '1') {
  assert.deepEqual(missing, []);
  assert.deepEqual(surfaces.flatMap(surface => surface.failures), []);
}
