import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readApplicationSource } from '../scripts/helpers/application-source.cjs';

const app = readApplicationSource();
const foundation = readFileSync(new URL('../src/design-system/foundation.css', import.meta.url), 'utf8');
const debtStart = app.indexOf('function DebtManagementView(');
const debtEnd = app.indexOf('function CustomerPortalView(', debtStart);

assert(debtStart >= 0, 'Debt management view must exist.');
assert(debtEnd > debtStart, 'Debt management view must have a stable boundary.');

const debtView = app.slice(debtStart, debtEnd);
const header = app.slice(app.indexOf('const renderHeader = () => {'), app.indexOf('const renderExecutiveDashboard ='));

assert.doesNotMatch(header, /renderGlobalSearchTrigger/, 'Global search must remain removed.');
assert.match(header, /else if \(activeTab === 'debt'\) setDebtSearchOpen\(prev => !prev\)/, 'Debt-specific search must remain available.');
const screen = readFileSync(new URL('../development/hd-manager/application/src/features/debt/DebtReferenceScreens.jsx', import.meta.url), 'utf8');
const summary = screen.match(/<div className="hd-ledger-directory-balances"[^>]*>([\s\S]*?)<\/div>/)?.[1] || '';
assert.match(summary, /onFilter\('debt'\)[\s\S]*?<span>Khách đang nợ<\/span><strong>\{formatMoney\(summary\.totalDebt\)\}<\/strong>/, 'The receivable total must select the debt list.');
assert.match(summary, /onFilter\('credit'\)[\s\S]*?<span>Công ty nợ khách<\/span><strong>\{formatMoney\(summary\.totalCredit\)\}<\/strong>/, 'The amount owed by the company must select the credit list.');
assert.equal((summary.match(/<button /g) || []).length, 2, 'The compact debt summary must contain both amounts.');
assert.match(debtView, /<DebtDirectoryHeader summary=\{debtOverviewSummary\}[^>]* filter=\{debtViewFilter\} onFilter=\{selectDebtViewFilter\}/, 'The compact header must use the live ledger totals and debt list filter.');
assert.match(debtView, /aria-label="Tìm khách hàng"/, 'The dedicated search field must remain available.');
assert.match(debtView, /displayDebtOrders\.slice\(0, debtOrderLimit\)/, 'Detailed orders must remain paged.');
assert.doesNotMatch(debtView, /fontFamily:/, 'Debt totals must inherit the shared platform font stack.');
assert.match(foundation, /--hd-font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,/);
assert.match(debtView, /label="Loại công nợ"[\s\S]*debtOverviewSummary\.debtCustomerCount[\s\S]*debtOverviewSummary\.creditCustomerCount/, 'Both customer counts must remain visible on the debt filters.');
assert.doesNotMatch(debtView, /Tổng công nợ toàn bộ khách/, 'The legacy total-debt helper text must not render.');
assert.doesNotMatch(debtView, /Tiền dư cần theo dõi/, 'The legacy credit helper text must not render.');
assert.doesNotMatch(debtView, /Trở về danh sách/, 'Customer debt detail must start with customer information, not a return row.');

console.log('Debt overview layout tests passed.');
