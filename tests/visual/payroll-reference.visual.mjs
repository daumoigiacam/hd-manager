import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { chromiumLaunchOptions } from '../helpers/chromium-launch-options.mjs';
import { buildEmployeePayrollPolicyUpdate } from '../../development/hd-manager/application/src/utils/payrollPolicyHistory.js';
import { createPayrollEmployeeSnapshot, createPayrollPeriodRecord } from '../../development/hd-manager/application/src/utils/payrollPeriodLock.js';
import { shiftPayrollMonth } from '../../development/hd-manager/application/src/features/payroll/payrollWorkspaceModel.js';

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
    await page.addInitScript(({ claims, store }) => {
      window.__initial_auth_token = 'hd-preview-auth-v1:' + encodeURIComponent(JSON.stringify(claims));
      const key = 'hd-manager-local-db-v2-clean-preview';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(store));
      window.__payrollShares = [];
      Object.defineProperty(navigator, 'share', { configurable: true, value: data => window.__payrollShares.push(data) });
    }, { claims: admin, store: draft });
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
