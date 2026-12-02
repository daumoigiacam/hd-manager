import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parse} from '@babel/parser';
import {selectRetainedReadProjection as select} from '../src/hooks/useRetainedReadProjection.js';

const identity=JSON.stringify(['session-a','company-a','employee-a','permissions-v1']);
const value={snapshots:[{id:'invoice-1',amount:67000}]},previous={identity,value};
test('background refresh keeps the last committed read without marking reconciliation complete',()=>{
  const result=select({pending:true,error:null,value:[]},previous,identity);
  assert.equal(result.available,true);assert.equal(result.retained,true);
  assert.equal(result.pending,true);assert.strictEqual(result.value,value);
});
test('account, tenant, permission, query changes, denial and errors cannot reuse private rows',()=>{
  for(const other of ['',identity+'new-session',JSON.stringify(['tenant-b']),JSON.stringify(['query-b'])]){
    const result=select({pending:true,error:null},previous,other);
    assert.equal(result.available,false);assert.equal(result.value,undefined);
  }
  for(const [projection,enabled] of [[{pending:true,error:null},false],[{pending:false,error:Error('denied')},true]]){
    const result=select(projection,previous,identity,enabled);
    assert.equal(result.available,false);assert.equal(result.value,undefined);
  }
});
test('a complete replacement, including an empty list, replaces the old read exactly',()=>{
  for(const next of [{snapshots:[]},{snapshots:[{id:'invoice-2',amount:57000}]}]){
    const result=select({pending:false,error:null,value:next},previous,identity);
    assert.strictEqual(result.value,next);assert.equal(result.retained,false);assert.equal(result.pending,false);
  }
  assert.equal(select({pending:true,error:null},null,identity).available,false);
});
const app=fs.readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
const orders=fs.readFileSync(new URL('../src/features/legacy/OrderManagementView.jsx',import.meta.url),'utf8');
test('actual Orders keeps live children, scope/query isolation and current-source write guards',()=>{
  assert.match(app,/OrderReadBoundary projection=\{orderLedgerProjection\} identity=\{orderReadIdentity\} enabled=\{orderLedgerSourcesAvailable\}/);
  assert.match(app,/orderReadIdentity=JSON.stringify\(\[currentReadOwnerKey,dashboardPrivacyScope\]\)/);
  assert.match(app,/renderContent\(ledger\)/);assert.match(app,/customerLedgerMap=\{orderReadLedgerMap\} readIdentity=\{orderReadIdentity\}/);
  assert.match(app,/orderMutationsReady=mainLedgerReady&&orderLedgerSourcesReady/);
  assert(app.includes('onAddOrder={(...args)=>runOrderCreation(args,orderReadIdentity)}'));
  for(const callback of ['onEditOrder','onAddPayment','onDeleteOrder'])assert(app.includes(callback+'={(...args)=>runOrderMutation('+callback+',args)}'));
  assert.match(orders,/useRetainedReadProjection\(orderViewProjection,presentationIdentity\)/);
  assert.match(orders,/JSON.stringify\(\[presentationIdentity,displayOrderRenderKey\]\)/);
  assert.match(orders,/if\(orderViewsReady\)onPrimaryReady\?\.\(\)/);
  assert(!orders.includes('Đang cập nhật phiếu xuất'));
  assert(!orders.includes('premium-orders-module space-y-4 animate-in'));
});
test('changing the date window preserves the accepted revenue, paid and debt arithmetic',()=>{
  const before=execFileSync('git',['show','8d367b86:development/hd-manager/application/src/features/legacy/OrderManagementView.jsx'],{encoding:'utf8',maxBuffer:2e6});
  const extract=(text,name)=>{
    let result;
    function visit(node){
      if(!node||typeof node!=='object')return;
      if(node.type==='VariableDeclarator'&&node.id?.name===name){
        const [selector,...arithmetic]=node.init.arguments[0].body.body;
        assert.equal(selector.declarations[0].id.name,'ordersForDate');
        result=arithmetic.map(statement=>text.slice(statement.start,statement.end).replaceAll('\r\n','\n'));
      }
      for(const[key,child]of Object.entries(node)){
        if(['loc','extra','comments'].includes(key))continue;
        if(Array.isArray(child))child.forEach(visit);else if(child?.type)visit(child);
      }
    }
    visit(parse(text,{sourceType:'module',plugins:['jsx']}));
    assert.equal(result?.length,2);
    return result;
  };
  assert.match(orders,/const ordersForDate = ordersInPeriod;/);
  assert.deepEqual(extract(orders,'periodRevenueSummary'),extract(before,'dailyOrderRevenueSummary'));
});
