import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import zxing from '@zxing/library';
const { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } = zxing;

const browserPath = process.env.HD_MANAGER_VISUAL_QA_BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const baseUrl = process.env.HD_MANAGER_INVOICE_APP_URL || 'http://127.0.0.1:5207/';
const claims = { uid: 'emp_admin', identityId: 'emp_admin', appUserId: 'emp_admin', companyId: 'comp_preview', companyName: 'Công ty HD Preview', accountType: 'employee', role: 'super_admin', name: 'Quản trị Demo', phone: '0909000001' };
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const token = `hd-preview-auth-v1:${encodeURIComponent(JSON.stringify(claims))}`;
const scenario = process.argv[2] || 'partial';
const total = 1878000;
const collected = { partial: 60000, unpaid: 0, 'old-debt': 60000, settled: total, 'one-dong': total - 1 }[scenario];
assert.notEqual(collected, undefined, `Unknown payment scenario: ${scenario}`);
const oldDebt = scenario === 'old-debt' ? 200000 : 0;
const due = total - collected + oldDebt;
const money = amount => `${amount.toLocaleString('vi-VN')} đ`;
const payment = { id: 'p_invoice', companyId: 'comp_preview', customerId: 'c_invoice', amount: collected, date: today, createdAt: `${today}T10:00:00+07:00`, matchedOrderId: 'o_invoice', approvalStatus: 'approved', allocationMode: 'matched_order_first' };
const store = {
  companies: { comp_preview: { id: 'comp_preview', name: 'Công ty HD Preview', ownerPhone: '0909000001', bankId: 'STB', bankName: 'Sacombank', bankAccountName: 'HOANG VAN DUC', bankAccountNumber: '050086470672', invoiceTemplateId: 'template-07' } },
  customers: { c_invoice: { id: 'c_invoice', companyId: 'comp_preview', name: 'Khách kiểm thử hóa đơn', phone: '0909123456', address: 'Bình Dương', isArchived: false, openingDebtAmount: oldDebt, openingDebtDate: '2000-01-01' } },
  products: { p_invoice: { id: 'p_invoice', companyId: 'comp_preview', name: 'Gà Móc Sạch Cắt Chân', price: 60000, image: '/invoice/white-chicken-farm.webp', isArchived: false } },
  orders: { o_invoice: { id: 'o_invoice', companyId: 'comp_preview', customerId: 'c_invoice', date: today, createdAt: `${today}T09:00:00+07:00`, amount: 1818000, paidAmount: 120000, discount: 0, customerExtraExpense: 0, status: 'unpaid', reviewStatus: 'approved', isArchived: false, items: [{ productId: 'p_invoice', description: 'Gà Móc Sạch Cắt Chân', quantity: 30.3, quantityUnit: 'Kg', unitPrice: 60000, amount: 1818000 }] } },
  payments: collected > 0 ? { p_invoice: payment } : {
    p_invoice: { ...payment, amount: 60000, isArchived: true },
    p_pending: { ...payment, id: 'p_pending', amount: 30000, approvalStatus: 'pending_handover' },
  },
};
const browser = await chromium.launch({ executablePath: browserPath, headless: true });
try {
  await mkdir('test-results/invoice-templates', { recursive: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(({ initialToken, initialStore }) => {
    window.__initial_auth_token = initialToken;
    window.__invoiceCanvasDraws = [];
    const textByCanvas = new WeakMap();
    const originalFillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (value, x, y, ...args) {
      const entries = textByCanvas.get(this.canvas) || [];
      entries.push({ value: String(value), y });
      textByCanvas.set(this.canvas, entries);
      return originalFillText.call(this, value, x, y, ...args);
    };
    const originalToBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
      const entries = textByCanvas.get(this);
      return originalToBlob.call(this, async blob => {
        if (blob && entries?.some(entry => entry.value === 'Còn phải thu')) {
          const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
          window.__invoiceCanvasDraws.push({ entries, digest: Array.from(new Uint8Array(digest)) });
        }
        callback(blob);
      }, ...args);
    };
    localStorage.setItem('hd_performance_monitor', 'true');
    window.__invoiceShareCalls = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: ({ files }) => Boolean(files?.length) });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ files = [] }) => {
      window.__invoiceShareCalledAt = performance.now();
      window.__invoiceShareCalls.push(await Promise.all(files.map(async (file) => ({
        name: file.name,
        size: file.size,
        mime: file.type,
        digest: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())))
      }))));
    } });
    if (!localStorage.getItem('hd-manager-local-db-v2-clean-preview')) {
      localStorage.setItem('hd-manager-local-db-v2-clean-preview', JSON.stringify(initialStore));
    }
  }, { initialToken: token, initialStore: store });
  await page.goto(new URL('/qa-owner', baseUrl).href, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-hd-shell="enterprise"]').waitFor({ timeout: 30000 });
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: /Mẫu hóa đơn/ }).count(), 0);
  assert.equal(await page.locator('.invoice-settings').count(), 0);
  await page.screenshot({ path: 'test-results/invoice-templates/settings-mobile.png', fullPage: true });

  await nav.getByRole('button', { name: 'Trang chủ', exact: true }).click();
  await page.getByRole('button', { name: 'Đơn hàng', exact: true }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: /Khách kiểm thử hóa đơn/ }).first().click();
  await page.locator('.hd-order-detail-layer').waitFor();
  await page.waitForFunction(() => Boolean(document.elementFromPoint(80, 20)?.closest('.hd-order-detail-layer')));
  assert.equal(await page.locator('.hd-order-detail-header h1').evaluate((node) => getComputedStyle(node).color), 'rgb(255, 255, 255)');
  assert.equal(await page.locator('.hd-order-detail-content .invoice-document').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Mẫu hóa đơn', exact: true }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Xem hóa đơn', exact: true }).count(), 0);
  assert.equal(await page.getByText('Chi tiết và thao tác').count(), 0);
  assert.equal(await page.locator('.hd-receipt-actions').count(), 1);
  assert.equal(await page.locator('.hd-order-detail-header h1').innerText(), 'Khách kiểm thử hóa đơn');
  assert.equal(await page.locator('.hd-order-detail-content button[title="Sửa số lượng"]').count(), 1);
  assert.ok(await page.locator('.hd-order-detail-content button[title="Sửa số lượng"]').isVisible());
  await page.screenshot({ path: 'test-results/invoice-templates/order-detail-mobile.png' });
  await page.locator('.hd-order-detail-content button[title="Sửa số lượng"]').click();
  await page.getByLabel('Số lượng').fill('31.3');
  const editStartedAt = Date.now();
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await page.locator('.hd-order-detail-content').getByText(/1\.878\.000/).first().waitFor({ timeout: 15000 });
  await page.evaluate(() => { window.__invoiceCacheRecords = []; window.__invoiceCacheReading = false; });
  await page.waitForFunction((startedAt) => {
    const ready = window.__invoiceCacheRecords.some(record => record.scope === 'sales_order_invoice'
      && record.entityId === 'o_invoice' && record.createdAt >= startedAt
      && record.sourceKey.includes('1878000') && record.payload?.blob?.size > 5000);
    if (ready || window.__invoiceCacheReading) return ready;
    window.__invoiceCacheReading = true;
    const request = indexedDB.open('hd-manager-share-image-cache');
    request.onerror = () => { window.__invoiceCacheReading = false; };
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('assets')) { db.close(); window.__invoiceCacheReading = false; return; }
      const records = db.transaction('assets', 'readonly').objectStore('assets').getAll();
      records.onerror = () => { db.close(); window.__invoiceCacheReading = false; };
      records.onsuccess = () => {
        window.__invoiceCacheRecords = records.result;
        window.__invoiceCacheReading = false;
        db.close();
      };
    };
    return false;
  }, editStartedAt, { timeout: 5000 }).catch(async error => {
    console.log(JSON.stringify(await page.evaluate(() => ({
      startup: window.__HD_STARTUP_TIMING__, events: window.hdPerformanceMonitor?.events(),
      records: window.__invoiceCacheRecords.map(record => ({ sourceKey: record.sourceKey, scope: record.scope, entityId: record.entityId })),
    }))));
    throw error;
  });
  const cacheWarmMs = Date.now() - editStartedAt;
  const updatedShareCache = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('hd-manager-share-image-cache');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const records = request.result.transaction('assets', 'readonly').objectStore('assets').getAll();
      records.onerror = () => reject(records.error);
      records.onsuccess = () => resolve(records.result
        .filter((record) => record.scope === 'sales_order_invoice' && record.entityId === 'o_invoice')
        .map((record) => ({ createdAt: record.createdAt, sourceKey: record.sourceKey, bytes: record.payload?.blob?.size || 0 })));
    };
  }));
  assert.ok(updatedShareCache.some((record) => record.createdAt >= editStartedAt && record.sourceKey.includes('green-receipt-v6') && record.bytes > 5000), `Background preparation must persist the updated invoice, not the previous version: ${JSON.stringify(updatedShareCache)}`);
  const pngDataUrl = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('hd-manager-share-image-cache');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const records = request.result.transaction('assets', 'readonly').objectStore('assets').getAll();
      records.onerror = () => reject(records.error);
      records.onsuccess = () => {
        const record = records.result
          .filter((item) => item.scope === 'sales_order_invoice' && item.entityId === 'o_invoice' && item.sourceKey.includes('green-receipt-v6'))
          .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))[0];
        if (!record?.payload?.blob) return reject(new Error('Missing green invoice PNG'));
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(record.payload.blob);
      };
    };
  }));
  const png = Buffer.from(pngDataUrl.split(',')[1], 'base64');
  const pngDigest = Array.from(createHash('sha256').update(png).digest());
  const fileSuffix = scenario === 'partial' ? '' : `-${scenario}`;
  const invoiceDraw = await page.evaluate(digest => window.__invoiceCanvasDraws.find(draw => draw.digest.join(',') === digest), pngDigest.join(','));
  const readSummaryValue = label => {
    const row = invoiceDraw?.entries.find(entry => entry.value === label);
    return row && invoiceDraw.entries.find(entry => entry !== row && entry.y === row.y)?.value;
  };
  assert.equal(readSummaryValue('Tổng đơn này'), money(total));
  assert.equal(readSummaryValue('Đã thu'), money(collected));
  assert.equal(readSummaryValue('Công nợ cũ'), money(oldDebt));
  const labels = invoiceDraw.entries.map(entry => entry.value);
  assert.equal(labels.includes('Còn nợ đơn này'), false);
  const bannerPosition = labels.indexOf('Còn phải thu');
  assert.ok(bannerPosition >= 0);
  const bannerEnd = labels.indexOf(due > 0 ? 'Quét để chuyển khoản' : 'Cảm ơn quý khách!', bannerPosition + 1);
  assert.ok(bannerEnd > bannerPosition);
  const banner = labels.slice(bannerPosition + 1, bannerEnd);
  assert.ok(banner.includes(money(due)) || banner.includes(due.toLocaleString('vi-VN')) && banner.includes('đ'), JSON.stringify(banner));
  assert.equal(labels.includes('Quét để chuyển khoản'), due > 0);
  const { qrPixels, frame, card, corners } = await page.evaluate(async (invoiceDataUrl) => {
    const image = new Image();
    image.src = invoiceDataUrl;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const pixel = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data);
    const midX = Math.floor(canvas.width / 2);
    const midY = Math.floor(canvas.height / 2);
    const cardInset = Math.ceil(canvas.width * 8 / 896) + 1;
    const edgePixels = (inset) => [
      pixel(midX, inset), pixel(inset, midY),
      pixel(canvas.width - 1 - inset, midY), pixel(midX, canvas.height - 1 - inset),
    ];
    const corners = [pixel(0, 0), pixel(canvas.width - 1, 0),
      pixel(0, canvas.height - 1), pixel(canvas.width - 1, canvas.height - 1)];
    const width = Math.ceil(canvas.width * 0.43);
    const height = canvas.height - midY;
    const rgba = ctx.getImageData(0, midY, width, height).data;
    const luminance = Array.from({ length: rgba.length / 4 }, (_, index) => {
      const offset = index * 4;
      return (rgba[offset] + 2 * rgba[offset + 1] + rgba[offset + 2]) / 4;
    });
    return { qrPixels: { width, height, luminance }, frame: [...edgePixels(0), ...edgePixels(cardInset - 4)],
      card: edgePixels(cardInset), corners };
  }, pngDataUrl);
  for (const pixel of frame) assert.deepEqual(pixel, [239, 243, 239, 255], 'The exported frame must be narrow and even on all four sides.');
  const [top, ...whiteEdges] = card;
  assert.ok(top[3] === 255 && top[1] > top[0] && top[1] < 155, 'The green header must begin just inside the frame.');
  for (const pixel of whiteEdges) assert.deepEqual(pixel, [255, 255, 255, 255], 'The white card must begin just inside the frame.');
  for (const pixel of corners) assert.equal(pixel[3], 0, 'Each PNG corner must be transparent outside the rounded frame.');
  if (due > 0) {
    const qrPayload = new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(
      new RGBLuminanceSource(Uint8ClampedArray.from(qrPixels.luminance), qrPixels.width, qrPixels.height)
    )), new Map([[DecodeHintType.TRY_HARDER, true]])).getText();
    const fields = new Map();
    for (let offset = 0; offset < qrPayload.length;) {
      const size = Number(qrPayload.slice(offset + 2, offset + 4));
      fields.set(qrPayload.slice(offset, offset + 2), qrPayload.slice(offset + 4, offset + 4 + size));
      offset += 4 + size;
    }
    assert.equal(fields.get('54'), String(due));
    assert.match(fields.get('38'), /970403.*050086470672/);
    assert.match(fields.get('62'), /TT HDNVOICE/);
  }
  await writeFile(`test-results/invoice-templates/green-share-invoice${fileSuffix}.png`, png);
  const shareClickStartedAt = await page.evaluate(() => performance.now());
  await page.getByRole('button', { name: 'Chia sẻ hóa đơn' }).click();
  await page.waitForFunction(() => window.__invoiceShareCalls.length > 0, null, { timeout: 30000 });
  const shareOpenMs = await page.evaluate((startedAt) => window.__invoiceShareCalledAt - startedAt, shareClickStartedAt);
  assert.ok(shareOpenMs < 1500, `Cached invoice share should open promptly, observed ${Math.round(shareOpenMs)}ms.`);
  const sharedFile = (await page.evaluate(() => window.__invoiceShareCalls.at(-1)))[0];
  assert.match(sharedFile.name, /hoa-don-ban-hang\.png$/);
  assert.equal(sharedFile.mime, 'image/png');
  assert.ok(sharedFile.size > 5000);
  assert.deepEqual(sharedFile.digest, pngDigest);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-hd-shell="enterprise"]').waitFor({ timeout: 30000 });
  await page.waitForFunction(() => {
    const visible = node => node && node.getBoundingClientRect().height > 0;
    return visible(document.querySelector('.hd-order-detail-content'))
      || visible(document.querySelector('.hd-instant-nav'));
  }, null, { timeout: 15000 }).catch(async error => {
    await page.screenshot({ path: 'test-results/invoice-templates/reload-failure.png' });
    console.log(JSON.stringify(await page.evaluate(() => ({
      text: document.body.innerText.slice(0, 4000), startup: window.__HD_STARTUP_TIMING__,
    })).catch(() => ({ errors }))));
    throw error;
  });
  if (!await page.locator('.hd-order-detail-content').count()) {
    await nav.getByRole('button', { name: 'Trang chủ', exact: true }).click();
    await page.getByRole('button', { name: 'Đơn hàng', exact: true }).filter({ visible: true }).first().click();
    await page.getByRole('button', { name: /Khách kiểm thử hóa đơn/ }).first().click();
  }
  assert.equal(await page.locator('.hd-order-detail-content .invoice-document').count(), 0);
  assert.match(await page.locator('.hd-order-detail-content').innerText(), /1\.878\.000/);
  const reloadShareStartedAt = await page.evaluate(() => performance.now());
  await page.getByRole('button', { name: 'Chia sẻ hóa đơn' }).click();
  await page.waitForFunction(() => window.__invoiceShareCalls.length > 0, null, { timeout: 30000 });
  const reloadShareOpenMs = await page.evaluate((startedAt) => window.__invoiceShareCalledAt - startedAt, reloadShareStartedAt);
  assert.ok(reloadShareOpenMs < 1500, `Persisted invoice share should open promptly after reload, observed ${Math.round(reloadShareOpenMs)}ms.`);
  assert.deepEqual((await page.evaluate(() => window.__invoiceShareCalls.at(-1)))[0].digest, pngDigest);
  assert.deepEqual(errors, []);
  console.log(`Invoice share ${scenario}: total ${total}, collected ${collected}, old debt ${oldDebt}, due ${due}; PNG and ${due > 0 ? 'QR amount' : 'absence of a payable QR'} verified. Cache prepared in ${cacheWarmMs}ms; share opened in ${Math.round(shareOpenMs)}ms and ${Math.round(reloadShareOpenMs)}ms after reload.`);
} finally { await browser.close(); }
