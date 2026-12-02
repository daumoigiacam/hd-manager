import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';
import {prepareShareEntries,createShareArchive,createShareProgress,webFileShare,nativeFileShare,deliverShareFiles,deliverShareText,isShareDismissed} from '../src/utils/shareDelivery.js';
const entries=Array.from({length:4},(_,i)=>({name:`đơn-đặt-trang-${i+1}.png`,blob:new Blob([Uint8Array.from([137,80,78,71,i,255,0])],{type:'image/png'})}));
test('per-page retry tracks distinct pages; downloading one never erases a complete prior handoff',()=>{
 const progress=createShareProgress(4);
 assert.deepEqual(progress({status:'shared'},[3]),{status:'partial',count:1,savedCount:0,expectedCount:4});
 assert.equal(progress({status:'shared'},[3]).count,1);
 assert.equal(progress({status:'downloaded'},[0,1,2]).status,'partial','mixed modes must not claim all files were shared');
 assert.equal(progress({status:'shared'},[0,1,2,3]).status,'shared');
 assert.equal(progress({status:'downloaded'},[3]).status,'shared','later download must preserve already complete handoff');
 const saved=createShareProgress(4);assert.equal(saved({status:'downloaded'},[0,1,2,3]).status,'downloaded');
});
test('four pages and UTF-8 filenames survive one archive byte-for-byte',async()=>{
 const zip=await createShareArchive(entries), restored=unzipSync(new Uint8Array(await zip.arrayBuffer()));
 assert.deepEqual(Object.keys(restored),entries.map(e=>e.name));
 for(const e of entries)assert.deepEqual(restored[e.name],new Uint8Array(await e.blob.arrayBuffer()));
 assert.equal(zip.type,'application/zip');
});
test('empty, missing, duplicate or unsafe page rejects before any handoff',async()=>{
 for(const value of [[],[entries[0],entries[0]],[{name:'../bad.png',blob:entries[0].blob}],[{name:'empty.png',blob:new Blob([])}]]){
  assert.throws(()=>prepareShareEntries(value));
  let sends=0;await assert.rejects(deliverShareFiles({entries:value},{present:()=>{sends++;}}));assert.equal(sends,0);
 }
});
test('Web sends all four files synchronously from the click, exactly once',async()=>{
 let called=false;const nav={canShare:({files})=>files.length===4,share:({files,text})=>{
  called=true;assert.equal(text,undefined);assert.deepEqual(files.map(f=>f.name),entries.map(e=>e.name));
  return Promise.all(files.map(async(f,i)=>assert.deepEqual(new Uint8Array(await f.arrayBuffer()),new Uint8Array(await entries[i].blob.arrayBuffer()))));
 }};
 const pending=webFileShare(entries,{title:'QA',text:'omit for batch'},nav);assert.equal(called,true);await pending;
});
test('unsupported multi-file browser never silently truncates pages',()=>{
 let sends=0;assert.throws(()=>webFileShare(entries,{}, {canShare:()=>false,share:()=>sends++}),/từng ảnh/);assert.equal(sends,0);
});
test('receiver error never triggers an automatic second share or downloads',async()=>{
 let sends=0;await assert.rejects(webFileShare(entries,{}, {canShare:()=>true,share:async()=>{sends++;throw Error('receiver accepted only two');}}));assert.equal(sends,1);
});
test('native serializes unique immutable files and sends one complete batch',async()=>{
 let pending=0,sends=0;const names=[];
 const ports={writeFile:async(name,blob)=>{assert.equal(pending++,0);await Promise.resolve();pending--;names.push(name);assert(blob.size);return{uri:'file:///'+name};},share:async({files})=>{sends++;assert.equal(files.length,4);assert.equal(new Set(files).size,4);}};
 await nativeFileShare(entries,{},ports);await nativeFileShare(entries,{},ports);
 assert.equal(sends,2);assert.equal(new Set(names).size,8);
});
test('native preparation failure at any page sends nothing',async()=>{
 for(let fail=0;fail<4;fail++){
  let writes=0,sends=0;await assert.rejects(nativeFileShare(entries,{}, {writeFile:async()=>{if(writes++===fail)throw Error('storage full');return{uri:'file:///'+writes};},share:()=>sends++}));assert.equal(sends,0);
 }
 await assert.rejects(nativeFileShare(entries,{}, {writeFile:async()=>({uri:'same'}),share:()=>assert.fail()}),/Chưa gửi/);
});
test('native receiver error opens recovery with all pages without automatic resend',async()=>{
 let sends=0,saves=0,presents=0;const result=await deliverShareFiles({entries},{platform:'android',canShare:async()=>({value:true}),writeFile:async name=>({uri:'file:///'+name}),share:async()=>{sends++;throw Error('target failed');},saveFile:()=>saves++,
 present:async options=>{presents++;assert.equal(options.entries.length,4);assert.match(options.initialError,/chưa hoàn tất/);return{status:'cancelled'};}});
 assert.equal(result.status,'cancelled');assert.deepEqual([sends,saves,presents],[1,0,1]);
});
test('cancellation does not download, retry or mark native share completed',async()=>{
 const result=await deliverShareFiles({entries},{platform:'android',canShare:async()=>({value:true}),writeFile:async name=>({uri:'file:///'+name}),share:async()=>{throw Object.assign(Error('cancelled'),{name:'AbortError'});},present:()=>assert.fail()});assert.equal(result.status,'cancelled');
 assert.equal(isShareDismissed({name:'DataError',message:'file transfer failed'}),false);
});
test('Web preview waits for fresh gesture and prevents concurrent actions',async()=>{
 let finish;const first=deliverShareFiles({entries},{platform:'web',present:options=>{assert.equal(options.entries.length,4);return new Promise(r=>finish=r);}});
 const second=await deliverShareFiles({entries},{present:()=>assert.fail()});assert.equal(second.status,'busy');finish({status:'cancelled'});await first;
 const next=await deliverShareFiles({entries},{platform:'web',present:()=>({status:'cancelled'})});assert.equal(next.status,'cancelled');
});
test('text invokes browser share without awaiting Capacitor Web proxy',async()=>{
 let sends=0;const result=await deliverShareText({title:'QA',text:'synthetic'}, {platform:'web',navigator:{share:()=>{sends++;return Promise.resolve();}},canShare:()=>assert.fail()});assert.equal(result.status,'shared');assert.equal(sends,1);
});
test('expired activation or ambiguous text failure requires explicit fresh gesture',async()=>{
 for(const active of [false,true]){
  let sends=0,presents=0;const result=await deliverShareText({text:'synthetic'}, {platform:'web',navigator:{userActivation:{isActive:active},share:async()=>{sends++;throw Error('receiver failed');}},present:async({text})=>{presents++;assert.equal(text,'synthetic');return{status:'cancelled'};}});
  assert.equal(result.status,'cancelled');assert.equal(sends,active?1:0);assert.equal(presents,1);
 }
});
test('100 consecutive four-page Web preparations recover after alternating cancellation and receiver failure',async()=>{
 let sends=0;
 for(let cycle=0;cycle<100;cycle++){
  const result=await deliverShareFiles({entries},{platform:'web',navigator:{canShare:()=>true,share:async({files})=>{
   sends++;assert.equal(files.length,4);assert.deepEqual(files.map(f=>f.name),entries.map(e=>e.name));
   if(cycle%3===0)throw Object.assign(Error('cancelled'),{name:'AbortError'});
   if(cycle%3===1)throw Object.assign(Error('receiver failed after some pages'),{name:'DataError'});
  }},present:async({send})=>{
   try{return await send(entries);}catch(error){return{status:isShareDismissed(error)?'cancelled':'failed'};}
  }});
  assert.equal(result.status,['cancelled','failed','shared'][cycle%3]);
 }
 assert.equal(sends,100,'exactly one user-intended handoff per cycle; no retries or partial arrays');
});

test('direct invoice sharing invokes Web Share on the click with one PNG and no file selector', async () => {
  let payload;
  const [invoice] = entries;
  const result = deliverShareFiles({ entries: [invoice], direct: true }, {
    platform: 'web',
    navigator: { canShare: ({ files }) => files.length === 1, share: value => { payload = value; } },
    present: () => assert.fail('Direct sharing must bypass the file selector'),
    saveFile: () => assert.fail('Successful sharing must not save a copy'),
  });
  assert.equal(payload.files[0].name, invoice.name);
  assert.equal(payload.files[0].type, 'image/png');
  assert.deepEqual(await result, { status: 'shared', count: 1 });
});

test('direct invoice fallback saves one PNG and cancellation does not save', async () => {
  const [invoice] = entries;
  for (const scenario of ['unavailable', 'expired', 'failed', 'cancelled']) {
    let saves = 0;
    const result = await deliverShareFiles({ entries: [invoice], direct: true }, {
      platform: 'web',
      navigator: {
        userActivation: { isActive: scenario !== 'expired' },
        share: scenario === 'unavailable' ? undefined : async () => {
          assert.notEqual(scenario, 'expired');
          throw new DOMException('Share interrupted', scenario === 'cancelled' ? 'AbortError' : 'DataError');
        },
      },
      present: () => assert.fail('Invoice fallback must bypass the file selector'),
      saveFile: async (name, blob) => {
        saves++;
        assert.equal(name, invoice.name);
        assert.equal(blob, invoice.blob);
        return { status: 'downloaded' };
      },
    });
    assert.equal(result.status, scenario === 'cancelled' ? 'cancelled' : 'downloaded');
    assert.equal(saves, scenario === 'cancelled' ? 0 : 1);
  }
});

test('direct Android invoice share uses the native chooser once with the prepared PNG', async () => {
  const [invoice] = entries;
  let writes = 0;
  let shares = 0;
  const result = await deliverShareFiles({ entries: [invoice], direct: true }, {
    platform: 'android',
    canShare: async () => ({ value: true }),
    writeFile: async (name, blob) => {
      writes++;
      assert.ok(name.endsWith(invoice.name));
      assert.equal(blob, invoice.blob);
      return { uri: 'file:///cache/invoice.png' };
    },
    share: async ({ files }) => {
      shares++;
      assert.deepEqual(files, ['file:///cache/invoice.png']);
    },
    present: () => assert.fail('Android invoice must bypass the file selector'),
    saveFile: () => assert.fail('Successful sharing must not save a copy'),
  });
  assert.deepEqual(result, { status: 'shared', count: 1 });
  assert.deepEqual([writes, shares], [1, 1]);
});

test('direct web and Android sharing hand off the complete multi-page selection exactly once', async () => {
  for (const platform of ['web', 'android']) {
    let names;
    const ports = {
      platform,
      navigator: { canShare: ({ files }) => files.length === entries.length, share: ({ files }) => { names = files.map(file => file.name); } },
      canShare: async () => ({ value: true }),
      writeFile: async name => ({ uri: 'file:///' + name }),
      share: ({ files }) => { names = files; },
      present: () => assert.fail('The selected files must go directly to the system share sheet'),
      saveFile: () => assert.fail('Successful sharing must not download'),
    };
    const pending = deliverShareFiles({ entries, direct: true }, ports);
    if (platform === 'web') assert.deepEqual(names, entries.map(entry => entry.name));
    assert.deepEqual(await pending, { status: 'shared', count: entries.length });
    assert.equal(names.length, entries.length);
    for (const [i, entry] of entries.entries()) assert.ok(names[i].endsWith(entry.name));
  }
});

test('unsupported direct multi-page browser downloads one complete archive without a dialog', async () => {
  const result = await deliverShareFiles({ entries, direct: true, archiveFilename: 'đơn-đặt.zip' }, {
    platform: 'web',
    navigator: { canShare: () => false, share: () => assert.fail() },
    present: () => assert.fail(),
    saveFile: async (name, blob) => {
      assert.equal(name, 'đơn-đặt.zip');
      const restored = unzipSync(new Uint8Array(await blob.arrayBuffer()));
      assert.deepEqual(Object.keys(restored), entries.map(entry => entry.name));
      for (const entry of entries) assert.deepEqual(restored[entry.name], new Uint8Array(await entry.blob.arrayBuffer()));
      return { status: 'downloaded' };
    },
  });
  assert.equal(result.status, 'downloaded');
});
