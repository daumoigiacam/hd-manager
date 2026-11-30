import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { transformSync } from 'esbuild';

const require = createRequire(import.meta.url);
function readControl(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const { code } = transformSync(source, { loader: 'jsx', format: 'cjs' });
  const module = { exports: {} };
  Function('module', 'exports', 'require', code)(module, module.exports, require);
  return module.exports.default;
}
const week = readControl('../src/features/orders/OrderRequestWeek.jsx');
const selector = readControl('../src/design-system/SectionSelector.jsx');

test('choosing a day in the current strip keeps all seven dates, including across New Year', () => {
  let value = '2027-01-02';
  const buttons = () => week({ value, today: '2027-01-02', onChange: next => { value = next; } }).props.children;
  const before = buttons().map(button => button.props['aria-label']);
  assert.deepEqual(before, ['27/12/2026','28/12/2026','29/12/2026','30/12/2026','31/12/2026','01/01/2027','02/01/2027']);
  buttons()[2].props.onClick();
  assert.equal(value, '2026-12-29');
  assert.deepEqual(buttons().map(button => button.props['aria-label']), before);
  assert.deepEqual(buttons().filter(button => button.props['aria-pressed']).map(button => button.key), [value]);
});
test('dates selected with the existing picker show the corresponding Monday–Sunday week', () => {
  const buttons = week({ value: '2024-02-29', today: '2026-11-30' }).props.children;
  assert.equal(buttons[0].key, '2024-02-26');
  assert.equal(buttons[6].key, '2024-03-03');
  assert.equal(buttons[3].props['aria-pressed'], true);
  assert.equal(week({ value: '', today: '2026-11-30' }), null);
});
test('a view-only section selector exposes only supplied sections and never submits its parent form', () => {
  let value = 'list';
  const items = [['list','Danh sách'], ['history','Lịch sử']];
  const group = () => selector({ label: 'Phiếu xuất kho', items, value, onChange: next => { value = next; } });
  assert.deepEqual(group().props.children.map(button => button.props.children), ['Danh sách','Lịch sử']);
  assert.ok(group().props.children.every(button => button.props.type === 'button'));
  group().props.children[1].props.onClick();
  assert.equal(value, 'history');
  assert.deepEqual(group().props.children.map(button => button.props['aria-pressed']), [false,true]);
});

// Execute the actual quick-action effect, with UI setters recorded in order.
// The surrounding warehouse component is never mounted and no backend is used.
async function dispatchQuickActionEffect() {
  const { parse } = await import('@babel/parser');
  const source = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx'] });
  const component = ast.program.body.find(node => node.type === 'FunctionDeclaration' && node.id?.name === 'WarehouseDispatchView');
  const effect = component.body.body
    .filter(node => node.type === 'ExpressionStatement' && node.expression.type === 'CallExpression' && node.expression.callee.name === 'useEffect')
    .map(node => node.expression.arguments[0])
    .find(node => source.slice(node.start, node.end).includes("quickActionIntent?.type !== 'create_warehouse_dispatch'"));
  assert.ok(effect, 'warehouse create quick action must be present');
  return bindings => Function(...Object.keys(bindings), `return (${source.slice(effect.start, effect.end)})();`)(...Object.values(bindings));
}

test('quick create reveals the warehouse entry before opening and focusing its customer picker', async () => {
  const run = await dispatchQuickActionEffect();
  for (const previousPanel of ['entry', 'list', 'history']) {
    let panel = previousPanel;
    const events = [];
    run({
      quickActionIntent: { type: 'create_warehouse_dispatch', id: 'qa' }, canCreate: true,
      setDispatchPanel: value => { panel = value; events.push('panel:' + value); },
      setDispatchPickerOpen: value => events.push('picker:' + value),
      window: { requestAnimationFrame: callback => callback() },
      dispatchCustomerSearchInputRef: { current: {
        focus: () => { assert.equal(panel, 'entry'); events.push('focus'); },
        select: () => events.push('select')
      } },
      onQuickActionHandled: () => events.push('handled')
    });
    assert.deepEqual(events, ['panel:entry', 'picker:customer', 'focus', 'select', 'handled']);
  }
});

test('warehouse quick create retains the permission boundary and ignores unrelated intents', async () => {
  const run = await dispatchQuickActionEffect();
  const events = [];
  const bindings = {
    quickActionIntent: { type: 'create_warehouse_dispatch' }, canCreate: false,
    setDispatchPanel: () => events.push('panel'), setDispatchPickerOpen: () => events.push('picker'),
    window: { requestAnimationFrame: () => events.push('focus') },
    onQuickActionHandled: () => events.push('handled')
  };
  run(bindings);
  assert.deepEqual(events, ['handled']);
  events.length = 0;
  run({ ...bindings, canCreate: true, quickActionIntent: { type: 'create_order' } });
  assert.deepEqual(events, []);
});