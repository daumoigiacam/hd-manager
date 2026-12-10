import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { chromiumLaunchOptions } from '../helpers/chromium-launch-options.mjs';

const root = fileURLToPath(new URL('../../development/hd-manager/application', import.meta.url));
const entry = fileURLToPath(new URL('../helpers/login-security-harness.jsx', import.meta.url)).replaceAll('\\', '/');
const output = fileURLToPath(new URL('../../test-results/login-security/', import.meta.url));
const emulator = 'http://127.0.0.1:9198';
const project = 'demo-hd-auth-sms';
const phone = '090' + randomInt(1000000, 9999999);
const html = '<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script type="module" src="/@fs/' + entry + '"></script></body></html>';
await mkdir(output, { recursive: true });
Object.assign(process.env, {
  VITE_DATA_MODE: 'cloud', VITE_HD_PHONE_OTP: 'true', VITE_FIREBASE_EMULATORS: 'true', VITE_FIREBASE_PROJECT_ID: project,
  VITE_FIREBASE_API_KEY: 'demo-app-key', VITE_FIREBASE_AUTH_DOMAIN: project + '.firebaseapp.com',
  VITE_FIREBASE_AUTH_EMULATOR_PORT: '9198', VITE_FIRESTORE_EMULATOR_PORT: '8184',
});
const server = await createServer({
  root, configFile: root + '/vite.config.js', mode: 'emulator', logLevel: 'warn',
  server: { host: '127.0.0.1', port: 5410, fs: { allow: [root, process.cwd()] } },
  plugins: [{ name: 'hd-auth-test-fixture', configureServer(vite) {
    vite.middlewares.use(async (req, res, next) => {
      if (!req.url.startsWith('/qa-auth')) return next();
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(await vite.transformIndexHtml(req.url, html));
    });
  } }],
});
await server.listen();
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await chromium.launch(chromiumLaunchOptions());
const newestCode = async () => {
  const response = await fetch(emulator + '/emulator/v1/projects/' + project + '/verificationCodes');
  const { verificationCodes } = await response.json();
  return verificationCodes.filter(item => item.phoneNumber === '+84' + phone.slice(1)).at(-1)?.code;
};
try {
  for (const width of [320, 390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 820 } });
    await context.route('**/*', route => {
      const url = route.request().url();
      return url.startsWith(origin + '/') || url.startsWith(emulator + '/') ? route.continue() : route.abort();
    });
    if (width === 390) await context.addInitScript(() => {
      Object.defineProperty(Crypto.prototype, 'randomUUID', { value: undefined });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', problem => errors.push(problem.message));
    let otpRequests = 0;
    page.on('request', request => { if (request.url().includes('accounts:sendVerificationCode')) otpRequests += 1; });
    const shot = name => page.screenshot({ path: output + width + '-' + name + '.png' });
    const start = suffix => page.goto(origin + '/qa-auth' + (suffix || ''), { waitUntil: 'domcontentloaded', timeout: 45000 });
    const button = name => page.getByRole('button', { name, exact: true });
    const fillPhone = label => page.getByRole('textbox', { name: label, exact: true }).fill(phone);
    const enterOTP = async () => {
      await page.getByRole('heading', { name: 'Nhập mã' }).waitFor();
      const code = await newestCode();
      assert.match(code, /^\d{6}$/);
      await page.getByRole('textbox', { name: 'Mã xác thực 6 chữ số' }).fill(code);
      await button('Xác nhận').click();
    };
    try {
      await start();
      await fillPhone('Số điện thoại');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await shot('login');
      await button('Tiếp tục').click();
      await shot('password');
      const loginPassword = page.getByLabel('Mật khẩu', { exact: true });
      await loginPassword.fill('incorrect123');
      await button('Đăng nhập').click();
      await button('Thử lại').waitFor();
      assert.equal(await loginPassword.getAttribute('aria-invalid'), 'true');
      await shot('password-error');
      await loginPassword.fill('locked123');
      await button('Đăng nhập').click();
      await page.getByRole('heading', { name: 'Tạm khóa đăng nhập' }).waitFor();
      await shot('locked');
      await button('Đặt lại mật khẩu').click();
      await fillPhone('Số điện thoại đã đăng ký');
      assert.equal(await button('Dùng thiết bị tin cậy').count(), 0);
      assert.equal(await button('Gửi mã xác thực').isVisible(), true);
      assert.equal(await page.getByLabel('Mật khẩu mới', { exact: true }).count(), 0);
      if (width === 390) {
        await button('Gửi mã xác thực').click();
        await page.getByRole('heading', { name: 'Nhập mã' }).waitFor();
        await shot('otp');
        const otpInput = page.getByRole('textbox', { name: 'Mã xác thực 6 chữ số' });
        const expectedOtp = await newestCode();
        await otpInput.fill(expectedOtp === '000000' ? '111111' : '000000');
        await button('Xác nhận').click();
        await button('Nhập lại').waitFor();
        assert.equal(await otpInput.getAttribute('aria-invalid'), 'true');
        await shot('otp-error');
        await button('Nhập lại').click();
        assert.equal(await otpInput.inputValue(), '');
        await enterOTP();
        await page.getByLabel('Mật khẩu mới', { exact: true }).fill('newPass123');
        await page.getByLabel('Nhập lại', { exact: true }).fill('newPass123');
        await shot('new-password');
        await button('Lưu mật khẩu').click();
        await page.getByRole('heading', { name: 'Đã đổi mật khẩu' }).waitFor();
        assert.ok(await page.evaluate(() => testIdentity.recoveryVerified && testIdentity.passwordReset));
        await shot('recovery-success');
      }
      if (width === 390) {
        const beforeSignup = otpRequests;
        await start('?registration=duplicate');
        await button('Đăng ký').click();
        await fillPhone('Số điện thoại');
        await button('Gửi mã xác thực').click();
        await page.getByRole('dialog', { name: 'Số đã có tài khoản' }).waitFor();
        assert.equal(otpRequests, beforeSignup);
        await start('?registration=unavailable');
        await button('Đăng ký').click();
        await fillPhone('Số điện thoại');
        await button('Gửi mã xác thực').click();
        await page.getByRole('alert').getByText(/Chưa kiểm tra được số điện thoại/).waitFor();
        assert.equal(otpRequests, beforeSignup);

        await start('?registration=available');
        await page.clock.install();
        await button('Đăng ký').click();
        await fillPhone('Số điện thoại');
        await button('Gửi mã xác thực').click();
        await page.getByRole('heading', { name: 'Nhập mã' }).waitFor();
        assert.equal(otpRequests, beforeSignup + 1);
        await page.evaluate(() => { testIdentity.registeredSinceFirstCheck = true; });
        await page.clock.fastForward(31000);
        await button('Gửi lại').click();
        await page.getByRole('dialog', { name: 'Số đã có tài khoản' }).waitFor();
        assert.equal(await page.evaluate(() => testIdentity.registrationChecks), 2);
        assert.equal(otpRequests, beforeSignup + 1);
      }
      await start('?security&phone=' + phone);
      await page.getByRole('heading', { name: 'Bảo mật tài khoản', exact: true }).waitFor();
      await page.screenshot({ path: output + width + '-security.png', fullPage: true });
      if (width === 390) {
        await button('Xác minh số').click();
        const verification = page.getByRole('dialog', { name: 'Xác minh số điện thoại' });
        await verification.getByLabel('Mật khẩu hiện tại').fill('existingPass123');
        await verification.getByRole('button', { name: 'Gửi mã OTP' }).click();
        const otp = verification.getByRole('textbox', { name: 'Mã xác thực 6 chữ số' });
        await otp.waitFor();
        await shot('verify-phone');
        await otp.fill(await newestCode());
        await verification.getByRole('button', { name: 'Xác nhận', exact: true }).click();
        await page.getByText('Đã xác minh số điện thoại.', { exact: true }).waitFor();
        assert.equal(await page.evaluate(() => testIdentity.phoneVerified), true);
        assert.equal(await page.getByText('Đang tắt', { exact: true }).isVisible(), true);
      }
      await page.getByRole('button', { name: /Thiết bị tin cậy/ }).click();
      await page.getByRole('dialog', { name: 'Thiết bị tin cậy', exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Thu hồi Android · App HD' }).isVisible(), true);
      await shot('devices');
      await button('Quay lại').click();
      await button('Đổi mã PIN').click();
      for (const [step, pin] of ['112233', '445566', '445566'].entries()) {
        await page.getByLabel('Mã PIN 6 chữ số').fill(pin);
        if (step === 1) await shot('pin-ready');
        await button(step === 2 ? 'Lưu mã PIN' : 'Tiếp tục').click();
      }
      await page.getByText('Đã đổi PIN.').waitFor();
      assert.equal(await page.evaluate(() => testIdentity.changed.currentPin), '112233');
      await button('Đổi mật khẩu').click();
      await page.getByLabel('Mật khẩu hiện tại', { exact: true }).fill('existingPass123');
      await page.getByLabel('Mật khẩu mới', { exact: true }).fill('newPass123');
      await page.getByLabel('Nhập lại mật khẩu mới').fill('newPass123');
      await shot('security-password');
      await button('Lưu thay đổi').click();
      await page.waitForFunction(() => Boolean(window.testIdentity.loggedOut));
      assert.equal(await page.evaluate(() => testIdentity.changed.currentPassword), 'existingPass123');
      await button('Xóa tài khoản').click();
      await shot('delete-warning');
      assert.equal(await button('Tiếp tục').isEnabled(), false);
      await page.getByRole('checkbox', { name: 'Tôi hiểu và muốn xóa' }).check();
      await button('Tiếp tục').click();
      await page.getByLabel('Mật khẩu hiện tại').fill('existingPass123');
      await shot('delete-confirm');
      await page.getByRole('button', { name: 'Xóa vĩnh viễn tài khoản' }).click();
      await page.waitForFunction(() => Boolean(window.testIdentity.deleted));
      assert.deepEqual(errors, []);
      console.log('PASS auth screens ' + width);
    } catch (error) {
      await shot('failure').catch(() => {});
      console.error(errors, (await page.locator('body').innerText()).slice(0, 1200));
      throw error;
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await server.close();
}
