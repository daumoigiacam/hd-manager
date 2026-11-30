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
const templates = readFileSync(new URL('../development/hd-manager/application/src/design-system/mobile-templates.css', import.meta.url), 'utf8');
const summary = debtView.match(/<dl className="hd-debt-summary">([\s\S]*?)<\/dl>/)?.[1] || '';
assert.match(summary, /<dt>Khách đang nợ<\/dt><dd>\{formatCurrency\(debtOverviewSummary\.totalDebt\)\} đ<\/dd>/, 'The receivable total must precede the credit total.');
assert.match(summary, /<dt>Công ty đang nợ khách<\/dt><dd>\{formatCurrency\(debtOverviewSummary\.totalCredit\)\} đ<\/dd>/, 'The credit total must use the actual amount owed by the company.');
assert.equal((summary.match(/<dd>/g) || []).length, 2, 'The compact debt summary must contain both amounts.');
assert.match(templates, /\.hd-debt-summary\s*\{[^}]*display: grid[^}]*grid-template-columns: minmax\(0, 1fr\)/, 'The debt summary must stack its totals in a single mobile column.');
assert.doesNotMatch(debtView, /fontFamily:/, 'Debt totals must inherit the shared platform font stack.');
assert.match(foundation, /--hd-font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,/);
assert.match(debtView, /label="Loại công nợ"[\s\S]*debtOverviewSummary\.debtCustomerCount[\s\S]*debtOverviewSummary\.creditCustomerCount/, 'Both customer counts must remain visible on the debt filters.');
assert.doesNotMatch(debtView, /Tổng công nợ toàn bộ khách/, 'The legacy total-debt helper text must not render.');
assert.doesNotMatch(debtView, /Tiền dư cần theo dõi/, 'The legacy credit helper text must not render.');
assert.doesNotMatch(debtView, /Trở về danh sách/, 'Customer debt detail must start with customer information, not a return row.');

console.log('Debt overview layout tests passed.');
