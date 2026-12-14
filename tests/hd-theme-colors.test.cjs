
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { test } = require('node:test');
const postcss = require('postcss');
const themeColors = require('../development/hd-manager/application/scripts/helpers/hd-theme-colors.cjs');

const from = path.resolve(__dirname, '../development/hd-manager/application/src/theme-test.css');
const compile = async css => (await postcss([themeColors()]).process(css, { from })).css;

test('legacy aliases and utility opacity resolve directly to the shared RGB channels', async () => {
  const result = await compile(`
    [data-mobile-template] {
      --template-green: #167443;
      --hd-primary: var(--template-green);
    }
    .bg-blue-700 { background-color: rgb(29 78 216 / var(--tw-bg-opacity)); }
    .text-slate-500 { color: #64748b; }
    .border-input { border: 1px solid #cbd5e1; }
    input::placeholder { color: #94a3b8; }
    .glass { backdrop-filter: blur(12px); }
  `);
  assert.match(result, /--template-green: rgb\(var\(--hd-primary-rgb\)\)/);
  assert.match(result, /background-color: rgb\(var\(--hd-primary-rgb\) \/ var\(--tw-bg-opacity\)\)/);
  assert.match(result, /color: rgb\(var\(--hd-muted-rgb\)\)/);
  assert.match(result, /border: 1px solid rgb\(var\(--hd-input-line-rgb\)\)/);
  assert.match(result, /backdrop-filter: none/);
  assert.match(result, /input::placeholder \{ color: rgb\(var\(--hd-hint-rgb\)\)/);
});

test('warning, debt and delivery colors retain their status meanings', async () => {
  const result = await compile(`
    .warning { color: #7a4508; background: #fff1dc; }
    .debt { color: #b91c1c; background: #fce8e6; }
    .in-transit { color: #2563eb; background: #e6eefb; }
  `);
  for (const token of ['amber', 'amber-bg', 'red', 'red-bg', 'blue', 'blue-bg']) {
    assert.ok(result.includes(`var(--hd-${token}-rgb)`), token);
  }
  assert.doesNotMatch(result, /--hd-report-/);
  const chart = await compile('.business-report-chart { color: #2563eb; }');
  assert.match(chart, /var\(--hd-report-action-rgb\)/);
});

test('artwork URLs, bank brands and print colors pass through unchanged', async () => {
  const source = `
    .logo { background: url("data:image/svg+xml,%3Csvg%3E#abcdef"); }
    .bank-brand { color: #1d4ed8; }
    @media print { .invoice { color: #123456; } }
  `;
  assert.equal(await compile(source), source);
});

test('authored application styles reference the shared palette', () => {
  const source = path.dirname(from);
  const files = fs.readdirSync(source, { recursive: true }).filter(file =>
    file.endsWith('.css') && path.basename(file) !== 'hd-theme.css');
  const hardcoded = [];
  for (const file of files) {
    const root = postcss.parse(fs.readFileSync(path.join(source, file), 'utf8'));
    root.walkDecls(decl => {
      const value = decl.value.replace(/url\([^)]+\)/gi, '');
      if (/#[\da-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(\s*\d/i.test(value)) {
        hardcoded.push(file + ':' + decl.source.start.line);
      }
    });
  }
  assert.deepEqual(hardcoded, []);
});
