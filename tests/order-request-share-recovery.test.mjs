import assert from 'node:assert/strict';
import {appFunction} from './helpers/app-source-function.mjs';
import {hasCompleteOrderRequestShareBlobSet} from '../src/utils/orderRequestShare.js';
const blobs=[1,2,3,4].map(n=>new Blob([`page-${n}`],{type:'image/png'}));
let calls=0;
const buildOrderRequestSheetFilename=()=> 'orders';
const getOrderRequestSheetEntries=appFunction('getOrderRequestSheetEntries',{
 buildOrderRequestSheetFilename,hasCompleteOrderRequestShareBlobSet,
},{scope:'OrderRequestView'});
const share=appFunction('shareOrderRequestSheetBlobs',{
 buildOrderRequestSheetFilename,getOrderRequestSheetEntries,
 shareBlobFile:async({entries, direct, orderImages})=>{calls++;assert.ok(direct&&orderImages);assert.equal(entries.length,4);assert.deepEqual(entries.map(e=>e.blob),blobs);throw Error('recipient failed');}
},{scope:'OrderRequestView'});
await assert.rejects(share(blobs),/recipient failed/);assert.equal(calls,1);
await assert.rejects(share([new Blob([])]),/chưa đầy đủ/);assert.equal(calls,1);
console.log('Order request routes complete set through one recoverable delivery: PASS');

assert.deepEqual(getOrderRequestSheetEntries(Array(12).fill(blobs[0])).map(({name})=>name),
  Array.from({length:12},(_,i)=>'orders-trang-'+String(i+1).padStart(2,'0')+'.png'));
