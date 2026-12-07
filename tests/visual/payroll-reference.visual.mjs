import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { chromiumLaunchOptions } from '../helpers/chromium-launch-options.mjs';
import { buildEmployeePayrollPolicyUpdate } from '../../development/hd-manager/application/src/utils/payrollPolicyHistory.js';
import { createPayrollEmployeeSnapshot, createPayrollPeriodRecord } from '../../development/hd-manager/application/src/utils/payrollPeriodLock.js';
import { shiftPayrollMonth } from '../../development/hd-manager/application/src/features/payroll/payrollWorkspaceModel.js';
import { readPreviewJournal } from '../../development/hd-manager/application/src/mocks/preview-journal.js';

const base = process.env.HD_PAYROLL_QA_URL || 'http://127.0.0.1:5384/qa-owner';
const output = 'test-results/payroll-reference';
const companyId = 'comp_preview';
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const month = today.slice(0, 7);
const date = month + '-01';
const previousMonth = shiftPayrollMonth(month, -1);
const admin = { uid: 'emp_admin', identityId: 'emp_admin', appUserId: 'emp_admin', companyId, accountType: 'employee', role: 'super_admin', name: 'Quản trị QA' };
const employee = (id, values) => {
  const record = { id, companyId, role: 'employee', phone: '0909000071', startDate: '2020-01-01', probationDuration: 0, salaryMonthDays: 26, shiftStart: '07:00', shiftEnd: '16:00', ...values };
  return { ...record, ...buildEmployeePayrollPolicyUpdate({ nextEmployee: record, effectiveFrom: previousMonth + '-01' }) };
};
const driver = employee('qa_pay_driver', { name: 'Nguyễn Văn Út QA', position: 'Tài xế', basicSalary: 2600000, supportSalary: 260000, responsibilitySalary: 520000 });
const seller = employee('qa_pay_seller', { name: 'Lê Thị Hồng QA', phone: '0909000072', position: 'Kinh doanh', basicSalary: 2600000 });
const lockedDetails = { workDays: 1, baseSalaryCalc: 100000, supportSalary: 10000, responsibilitySalary: 20000, grossSalary: 130000, deductionTotal: 0, netSalary: 130000, endingDebt: 0 };
const lockedAt = date + 'T00:00:00+07:00';
const lockedSnapshot = createPayrollEmployeeSnapshot({ companyId, monthKey: previousMonth, employee: driver, salaryDetails: lockedDetails, lockedAt, lockedByEmployeeId: admin.uid });
const lockedPeriod = createPayrollPeriodRecord({ companyId, monthKey: previousMonth, snapshots: [lockedSnapshot], totals: { totalSalary: lockedDetails.netSalary }, lockedAt, lockedByEmployeeId: admin.uid });
const draft = {
  employees: { emp_admin: { ...admin, id: 'emp_admin', position: 'Chủ doanh nghiệp' }, [driver.id]: driver, [seller.id]: seller },
  companies: { comp_preview: { id: companyId, name: 'HD QA', employeeReviewsEnabled: false } },
  attendance: { [date + '_' + driver.id]: { id: date + '_' + driver.id, companyId, date, status: 'present', checkIn: date + 'T07:00:00+07:00', checkOut: date + 'T16:00:00+07:00' } },
  financials: {
    bonus: { id: 'bonus', companyId, empId: driver.id, date, type: 'bonus', amount: 60000 },
    advance: { id: 'advance', companyId, empId: driver.id, date, salaryMonth: month, type: 'advance', amount: 25000 },
  },
  customers: { owed: { id: 'owed', companyId, name: 'Khách nợ QA', empId: seller.id } },
  orders: { owed_order: { id: 'owed_order', companyId, customerId: 'owed', amount: 500000, date, reviewStatus: 'approved' } },
  payments: {}, payrollPeriods: { [lockedPeriod.id]: lockedPeriod }, payrollSnapshots: { [lockedSnapshot.id]: lockedSnapshot }, __replaceSeed: true,
};

await mkdir(output, { recursive: true });
const browser = await chromium.launch(chromiumLaunchOptions());
try {
  for (const width of [346, 390, 768]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, acceptDownloads: true });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', async message => {
      if (message.type() === 'error' && message.text().includes('HD Manager section render error')) {
        const stack = await message.args()[2].evaluate(error => error.stack).catch(() => message.text());
        errors.push(stack);
      }
    });
    await page.addInitScript(({ claims, store }) => {
      window.__initial_auth_token = 'hd-preview-auth-v1:' + encodeURIComponent(JSON.stringify(claims));
      const key = 'hd-manager-local-db-v2-clean-preview';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(store));
      window.__payrollShares = [];
      Object.defineProperty(navigator, 'share', { configurable: true, value: data => window.__payrollShares.push(data) });
    }, { claims: admin, store: draft });
    // Keep fixture authentication and storage local. Exercise the real HTTP
    // client for this one command against the intercepted response below.
    await page.route('**/src/mocks/identity-center-vps.js*', async route => {
      const response = await route.fetch();
      const source = await response.text();
      const replacement = source.replace(/export const requestPayrollPeriodRestore = [^;\n]+;/,
        "export { requestPayrollPeriodRestore } from '/src/services/identityCenter.js';");
      assert.notEqual(replacement, source);
      await route.fulfill({ response, body: replacement });
    });
    const button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();
    const screen = name => page.locator('[data-payroll-screen="' + name + '"]');
    const back = () => page.locator('.hd-payroll-reference-header').getByRole('button', { name: 'Quay lại', exact: true }).click();
    const shot = name => page.screenshot({ path: output + '/' + width + '-' + name + '.png', animations: 'disabled' });
    const openPayroll = async () => {
      if (!await button('Bảng lương').isVisible()) await page.getByRole('button', { name: /^(Tất cả|Thêm)$/ }).filter({ visible: true }).first().click();
      await button('Bảng lương').click();
      await screen('overview').waitFor().catch(async error => {
        console.error(errors, (await page.locator('body').innerText()).slice(-1200));
        throw error;
      });
    };
    const showRoster = () => screen('overview').getByRole('button', { name: /Xem cả / }).click();
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-hd-shell="enterprise"]').waitFor();
    await openPayroll();
    const overview = screen('overview');
    await overview.locator('.pr-key-value').getByText('165.000 đ', { exact: true }).waitFor().catch(async error => {
      console.error(await overview.innerText());
      throw error;
    });
    await shot('overview');
    const [download] = await Promise.all([page.waitForEvent('download'), overview.getByRole('button', { name: 'Xuất file' }).click()]);
    assert.match(await readFile(await download.path(), 'utf8'), /190000,25000,165000,0/);
    await overview.getByRole('button', { name: 'Kiểm tra & chốt', exact: true }).click();
    const close = page.getByRole('dialog', { name: /^Chốt lương tháng/ });
    await close.getByText('Bảo hiểm và thuế', { exact: true }).waitFor();
    await shot('close');
    await close.getByRole('button', { name: 'Quay lại bảng lương' }).click();
    await overview.getByRole('button', { name: /Chính sách lương/ }).click();
    await screen('policies').getByText('Tài xế', { exact: true }).waitFor();
    await shot('policies');
    await back();
    await showRoster();
    const roster = screen('employees');
    await roster.getByRole('searchbox', { name: 'Tìm tên hoặc bộ phận' }).fill('tai xe');
    await roster.getByText(driver.name, { exact: true }).waitFor();
    assert.equal(await roster.getByText(seller.name, { exact: true }).count(), 0);
    await roster.getByRole('searchbox', { name: 'Tìm tên hoặc bộ phận' }).clear();
    await roster.getByText(seller.name, { exact: true }).waitFor();
    await shot('roster');
    await roster.getByText(driver.name, { exact: true }).click();
    const detail = screen('detail');
    await detail.locator('.pr-key-value').getByText('165.000 đ', { exact: true }).waitFor();
    await shot('detail');
    await detail.getByRole('button', { name: 'Bảng chấm công' }).click();
    await detail.getByText(new RegExp(date)).first().waitFor();
    await detail.getByRole('button', { name: 'Gửi phiếu lương' }).click();
    assert.match(await page.evaluate(() => window.__payrollShares[0].text), /165\.000 đ/);
    await back();
    await roster.getByText(seller.name, { exact: true }).click();
    await detail.getByText('Khách nợ QA', { exact: true }).waitFor();
    await shot('debt-detail');
    await detail.getByRole('button', { name: /Xem sổ cấn trừ/ }).click();
    const ledger = screen('debt-ledger');
    const customerChoice = ledger.getByRole('checkbox', { name: /Khách nợ QA/ });
    await customerChoice.uncheck();
    await ledger.getByText('Dự kiến khấu trừ qua lương').waitFor();
    await ledger.getByRole('button', { name: 'Lưu khách cấn trừ' }).click();
    await ledger.getByText('Đã lưu danh sách khách cấn trừ cho kỳ này.').waitFor();
    assert.equal(await customerChoice.isChecked(), false);
    await customerChoice.check();
    await ledger.getByRole('button', { name: 'Lưu khách cấn trừ' }).click();
    await ledger.getByText('Đã lưu danh sách khách cấn trừ cho kỳ này.').waitFor();
    assert.equal(await customerChoice.isChecked(), true);
    await shot('debt-ledger');
    await back();
    await back();
    await roster.getByText(driver.name, { exact: true }).click();
    await detail.getByRole('button', { name: 'Mở cấu hình lương trong Nhân sự' }).click();
    const salaryProfile = page.locator('[data-editor-section="salary"]');
    await salaryProfile.waitFor();
    assert.equal((await salaryProfile.getByPlaceholder('Lương cơ bản', { exact: true }).inputValue()).replace(/\D/g, ''), '2600000');
    await salaryProfile.getByRole('button', { name: 'Điều chỉnh lương', exact: true }).click();
    await salaryProfile.getByPlaceholder('Lương cơ bản', { exact: true }).fill('5200000');
    await salaryProfile.getByLabel('Áp dụng chính sách từ ngày').fill(date);
    await button('Lưu thay đổi').click();
    await salaryProfile.waitFor({ state: 'hidden' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-hd-shell="enterprise"]').waitFor();
    await openPayroll();
    await screen('overview').locator('.pr-key-value').getByText('265.000 đ', { exact: true }).waitFor();
    await overview.getByRole('button', { name: 'Tháng trước' }).click();
    await overview.locator('.pr-key-value').getByText('130.000 đ', { exact: true }).waitFor();
    assert.match(await overview.innerText(), /Đã chốt/);
    await overview.getByRole('button', { name: 'Điều chỉnh kỳ lương' }).click();
    await roster.getByText(driver.name, { exact: true }).click();
    const adjustButton = detail.getByRole('button', { name: 'Điều chỉnh phiếu lương', exact: true });
    await adjustButton.click().catch(async error => {
      console.error(errors, await page.locator('main').innerText());
      throw error;
    });
    const adjustment = page.getByRole('dialog', { name: 'Điều chỉnh phiếu lương đã chốt' });
    const newNet = adjustment.getByLabel('Thực nhận sau điều chỉnh');
    const newDebt = adjustment.getByLabel('Dư nợ chuyển kỳ');
    const reason = adjustment.getByLabel('Lý do điều chỉnh');
    const saveAdjustment = adjustment.getByRole('button', { name: 'Lưu điều chỉnh' });
    assert.equal(await newNet.inputValue(), '130000');
    assert.equal(await newDebt.inputValue(), '0');
    await reason.fill('Đối chiếu lại phiếu lương');
    await saveAdjustment.click();
    await adjustment.getByText('Hãy thay đổi ít nhất một khoản tiền.').waitFor();
    await newNet.fill('-1000');
    await saveAdjustment.click();
    await adjustment.getByText('Nhập số tiền nguyên, từ 0 đồng trở lên.').waitFor();
    await newNet.fill('0');
    await newDebt.fill('25000');
    await saveAdjustment.click();
    await adjustment.waitFor({ state: 'hidden' }).catch(async error => {
      console.error(await adjustment.innerText());
      throw error;
    });
    await detail.getByText('Đối chiếu lại phiếu lương', { exact: true }).first().waitFor();
    await detail.locator('.pr-key-value').getByText('0 đ', { exact: true }).waitFor();
    await adjustButton.click();
    assert.equal(await newNet.inputValue(), '0');
    assert.equal(await newDebt.inputValue(), '25000');
    await newNet.fill('145000');
    await newDebt.fill('0');
    await reason.fill('Bổ sung tiền làm thêm sau đối chiếu');
    await saveAdjustment.click();
    await adjustment.waitFor({ state: 'hidden' });
    await detail.getByText('Bổ sung tiền làm thêm sau đối chiếu', { exact: true }).first().waitFor();
    await detail.locator('.pr-key-value').getByText('145.000 đ', { exact: true }).waitFor();
    const entries = await page.evaluate(() => Object.entries(localStorage));
    const storage = new Map(entries);
    const storageKey = 'hd-manager-local-db-v2-clean-preview';
    const saved = readPreviewJournal({
      getItem: key => storage.get(key),
      key: index => entries[index][0],
      length: entries.length,
    }, storageKey, JSON.parse(storage.get(storageKey)));
    assert.equal(saved.payrollSnapshots[lockedSnapshot.id].salaryDetails.netSalary, 130000);
    const correctedPeriod = saved.payrollPeriods[lockedPeriod.id];
    assert.equal(correctedPeriod.status, 'ADJUSTED');
    assert.equal(correctedPeriod.totals.totalSalary, 145000);
    assert.equal(correctedPeriod.totals.totalEndingDebt, 0);
    assert.equal(correctedPeriod.adjustmentCount, 2);
    const lastAdjustment = saved.payrollAdjustments[correctedPeriod.lastAdjustmentId];
    assert.equal(lastAdjustment.beforeSalaryDetails.endingDebt, 25000);
    assert.equal(lastAdjustment.afterSalaryDetails.endingDebt, 0);
    const savedAudit = saved.activityLogs['audit_' + lastAdjustment.id];
    assert.equal(savedAudit.adjustmentId, lastAdjustment.id);
    assert.equal(savedAudit.actorEmployeeId, admin.uid);
    const salaryCarry = Object.values(saved.payrollDebtCarryovers).find(item => item.employeeId === driver.id);
    assert.equal(salaryCarry.amount, 0);
    assert.equal(salaryCarry.isArchived, true);
    await back();
    await back();
    await overview.locator('.pr-key-value').getByText('145.000 đ', { exact: true }).waitFor();
    const restoreRequests = [];
    await page.route(/\/(restoreLockedPayrollPeriod|api\/payroll\/restore-period)$/, async route => {
      const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type' };
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers });
        return;
      }
      restoreRequests.push(route.request().postDataJSON());
      const retry = restoreRequests.length > 1;
      await route.fulfill({ status: retry ? 200 : 503, headers, json: retry
        ? { success: true, changedCount: 1 }
        : { success: false, message: 'Chưa xác nhận được kết quả khôi phục. Hãy thử lại.' } });
    });
    const restoreButton = overview.getByRole('button', { name: 'Khôi phục bản đã chốt' });
    await restoreButton.click();
    const restoreForm = overview.getByRole('form', { name: 'Khôi phục kỳ lương' });
    const confirmRestore = restoreForm.getByRole('button', { name: 'Xác nhận khôi phục' });
    assert.equal(await confirmRestore.isDisabled(), true);
    await restoreForm.getByRole('button', { name: 'Hủy' }).click();
    assert.equal(restoreRequests.length, 0);
    await restoreButton.click();
    await restoreForm.getByLabel('Lý do khôi phục').fill('Khôi phục theo bảng lương đã duyệt');
    await shot('restore-period');
    await confirmRestore.click();
    await overview.getByRole('status').filter({ hasText: /Chưa xác nhận được kết quả khôi phục/ }).waitFor().catch(async error => {
      console.error('Payroll restore UI', restoreRequests.length, (await overview.innerText()).slice(0, 1000));
      throw error;
    });
    await confirmRestore.click();
    await overview.getByRole('status').filter({ hasText: 'Đã khôi phục 1 phiếu theo bản chốt gốc.' }).waitFor();
    assert.equal(restoreRequests.length, 2);
    assert.deepEqual(restoreRequests[0], restoreRequests[1]);
    assert.equal(restoreRequests[0].monthKey, lockedPeriod.monthKey);
    assert.equal(restoreRequests[0].expectedAdjustmentId, lastAdjustment.id);
    assert.equal(restoreRequests[0].reason, 'Khôi phục theo bảng lương đã duyệt');
    await overview.getByRole('button', { name: 'Tháng sau' }).click();
    await overview.locator('.pr-key-value').getByText('265.000 đ', { exact: true }).waitFor();
    await showRoster();
    await roster.getByText(driver.name, { exact: true }).click();
    await detail.getByRole('button', { name: 'Hồ sơ BH·Thuế' }).click();
    const insuranceProfile = page.locator('[data-editor-section="insurance"]');
    await insuranceProfile.getByLabel('Bảo hiểm bắt buộc').check();
    await insuranceProfile.getByLabel('Kỳ áp dụng chính sách').fill(month);
    await insuranceProfile.getByLabel('Lương đóng BH').fill('5000000');
    await insuranceProfile.getByLabel('Vùng đóng BHTN').selectOption('2');
    await page.getByRole('button', { name: 'Thưởng phạt', exact: true }).click();
    await page.locator('[data-editor-section="overtime"]').getByLabel('Mức thưởng mỗi tháng').fill('600000');
    await button('Lưu thay đổi').click();
    await insuranceProfile.waitFor({ state: 'detached' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-hd-shell="enterprise"]').waitFor();
    await openPayroll();
    await overview.locator('.pr-key-value').getByText('340.000 đ', { exact: true }).waitFor();
    const [supplementCsv] = await Promise.all([page.waitForEvent('download'), overview.getByRole('button', { name: 'Xuất file' }).click()]);
    assert.match(await readFile(await supplementCsv.path(), 'utf8'), /890000,550000,340000,0,0,0,600000,525000,0/);
    await showRoster();
    await roster.getByText(driver.name, { exact: true }).click();
    await detail.getByText('525.000 đ', { exact: true }).waitFor();
    await detail.getByText('600.000 đ', { exact: true }).waitFor();
    await shot('statutory-payroll');
    assert.deepEqual(errors, []);
    console.log('Payroll reference flow passed at ' + width + ' px, with exact VND, CSV, share and saved HR policy updates.');
    await page.close();
  }
} finally {
  await browser.close();
}
