import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse } from '@babel/parser';

const source = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
let projectionGuard;
let sourceReadyProp;

function visit(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'VariableDeclarator' && node.id?.name === 'dispatchShortageReady') {
    projectionGuard = source.slice(node.init.start, node.init.end);
  }
  if (node.type === 'JSXOpeningElement' && node.name?.name === 'WarehouseDispatchView') {
    const prop = node.attributes.find(attribute => attribute.name?.name === 'sourceReady');
    if (prop?.value?.type === 'JSXExpressionContainer') {
      sourceReadyProp = source.slice(prop.value.expression.start, prop.value.expression.end);
    }
  }
  for (const [key, value] of Object.entries(node)) {
    if (['loc', 'comments', 'extra'].includes(key)) continue;
    if (Array.isArray(value)) value.forEach(visit);
    else if (value?.type) visit(value);
  }
}

visit(parse(source, { sourceType: 'module', plugins: ['jsx'] }));

test('completed empty projection cannot enable dispatch Save before tenant sources are confirmed', () => {
  assert.ok(projectionGuard, 'WarehouseDispatchView must guard Save on source and projection readiness');
  const ready = Function('sourceReady', 'dispatchShortageProjection', 'return (' + projectionGuard + ')');
  assert.equal(ready(false, { pending: false, error: null }), false);
  assert.equal(ready(true, { pending: true, error: null }), false);
  assert.equal(ready(true, { pending: false, error: Error('read failed') }), false);
  assert.equal(ready(true, { pending: false, error: null }), true);
  assert.match(source, /preparing=\{!dispatchShortageReady\}/);
});

test('dispatch route forwards verified cloud readiness regardless of JSX prop order', () => {
  assert.ok(sourceReadyProp, 'WarehouseDispatchView must receive sourceReady');
  const ready = Function('isVpsMode', 'isPreviewDataMode', 'moduleSourcesReady', 'return (' + sourceReadyProp + ')');
  assert.equal(ready(false, false, false), false);
  assert.equal(ready(false, false, true), true);
  assert.equal(ready(false, true, false), true);
  assert.equal(ready(true, false, false), true);
});
