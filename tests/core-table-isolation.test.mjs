import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { readApplicationSource } from '../scripts/helpers/application-source.cjs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { transformWithEsbuild } from 'vite';

test('request rows merge a customer name and keep each separate order accessible', { timeout: 10000 }, async () => {
  const source = await readFile(new URL('../src/features/orders/OrderRequestTableRows.jsx', import.meta.url), 'utf8');
  const compiled = await transformWithEsbuild(source, 'OrderRequestTableRows.jsx', { jsx: 'transform' });
  const body = compiled.code.replace(/^import .*;\s*$/gm, '').replace('export default', 'return');
  const Icon = () => null;
  const Component = new Function('React', 'Check', 'X', body)(React, Icon, Icon);
  assert.equal(Component.$$typeof, Symbol.for('react.memo'));
  const calls = [];
  const row = { rowKey: 'r-0', requestId: 'r', customerName: 'Customer', productName: 'Product',
    quantity: 3, quantityUnit: 'Kg', unitPrice: 42, warehouseDispatchStatus: 'dispatched' };
  const secondProduct = { ...row, rowKey: 'r-1', productName: 'More product', unitPrice: 84 };
  const otherOrder = { ...row, rowKey: 'other-0', requestId: 'other', requestPlacedAtTimeLabel: '08:42' };
  const thirdOrder = { ...row, rowKey: 'third-0', requestId: 'third', customerName: 'Other customer' };
  const props = {
    visibleRequestSalesGroups: [{ key: 'sales', salesName: 'Sales', customerGroups: [
      { key: 'c', rows: [row, secondProduct, otherOrder, { ...otherOrder, rowKey: 'other-1' }] },
      { key: 'd', rows: [thirdOrder] },
    ] }],
    isOwnerAccount: true, selectedRowKey: row.rowKey, canEditGeneral: false, canEditQuantity: false,
    canEditSizePrice: false, canDelete: false,
    openOrderEditor: requestId => calls.push(['order', requestId]),
    openOrderCellEditor: (...args) => calls.push(args), updateCustomerPortalOrderApproval: (...args) => calls.push(args),
    formatOrderRequestBranchLabel: r => r.branchName, getOrderRequestRowProductLabel: r => r.productName,
    formatDateLabel: v => v, getOrderRequestRowNoteText: r => r.note,
    formatSheetQuantity: (q, unit) => `${q} ${unit}`, formatOrderRequestSizeCell: () => '', formatCurrency: v => `${v}`,
  };
  const html = renderToStaticMarkup(React.createElement(Component, props));
  assert.equal((html.match(/data-request-customer-cell/g) || []).length, 2);
  assert.equal((html.match(/role="cell"/g) || []).length, 22);
  assert.match(html, /data-request-customer-cell="true" role="cell" rowSpan="4" style="vertical-align:middle"/i);
  assert.match(html, /<span>Customer<\/span>/);
  assert.equal((html.match(/<span>Customer<\/span>/g) || []).length, 1);
  assert.match(html, /More product/);
  assert.match(html, /3 Kg/);
  assert.match(html, /bg-emerald-50\/70/);
  const buttons = [];
  const visit = node => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!React.isValidElement(node)) return;
    if (node.type === 'button') buttons.push(node);
    visit(node.props.children);
  };
  visit(Component.type(props));
  assert.ok(buttons.length > 0 && buttons.every(button => button.props.disabled));
  const price = buttons.find(button => button.props.children === '42');
  assert.ok(price);
  const event = {};
  price.props.onClick(event);
  assert.deepEqual(calls, [[row, 'unitPrice', event]]);
  calls.length = 0;
  buttons.length = 0;
  visit(Component.type({ ...props, canEditGeneral: true }));
  const customers = buttons.filter(button => button.props.className === 'hd-request-customer-button');
  assert.equal(customers.length, 2);
  assert.ok(customers.every(button => !button.props.disabled));
  const otherOrderButtons = buttons.filter(button => button.props.title === 'Mở đơn đặt hàng này');
  assert.equal(otherOrderButtons.length, 1);
  customers.forEach(button => button.props.onClick(event));
  otherOrderButtons[0].props.onClick(event);
  assert.deepEqual(calls, [['order', 'r'], ['order', 'third'], ['order', 'other']]);
  calls.length = 0;
  buttons.length = 0;
  visit(Component.type({ ...props, canDelete: true }));
  buttons.find(button => button.props.title === 'Mở đơn đặt hàng này').props.onClick(event);
  assert.deepEqual(calls, [[otherOrder, 'customerId', event]]);
  const app = readApplicationSource();
  assert.match(app, /openOrderEditor={openRequestTableOrder}/);
  assert.match(app, /openOrderCellEditor=\{openRequestTableCell\}/);
  assert.match(app, /const openRequestTableCell = useCurrentCallback\(openOrderCellEditor\)/);
});
