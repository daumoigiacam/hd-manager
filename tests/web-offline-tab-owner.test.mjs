import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {chromiumLaunchOptions} from './helpers/chromium-launch-options.mjs';

test('a second browser tab waits without replacing the Offline owner and takes over after it closes cleanly',async()=>{
  const module=await readFile('development/hd-manager/application/src/data/webOfflineTabOwner.js');
  const server=createServer((req,res)=>{
    if(req.url==='/owner.js'){res.setHeader('Content-Type','text/javascript');res.end(module);return;}
    res.setHeader('Content-Type','text/html');
    res.end('<script type="module">import {createWebOfflineTabOwner} from "/owner.js";window.events=[];window.owner=createWebOfflineTabOwner({projectId:"demo-tabs",onAcquire(){events.push("acquired");},onWait(){events.push("waiting");},async onYield(){events.push("draining");if(window.pendingWrite)await window.pendingWrite;events.push("released");},onError(e){events.push(e.message);}});owner.open();</script>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch(chromiumLaunchOptions());
    const context=await browser.newContext();
    const origin='http://127.0.0.1:'+server.address().port;
    const first=await context.newPage();
    await first.goto(origin);
    await first.waitForFunction(()=>window.events?.includes('acquired'));
    await first.evaluate(()=>{window.pendingWrite=new Promise(resolve=>{window.finishWrite=resolve;});});
    const second=await context.newPage();
    await second.goto(origin);
    await second.waitForFunction(()=>window.events?.includes('waiting'));
    assert.deepEqual(await first.evaluate(()=>events),['acquired']);
    await second.evaluate(()=>owner.open(true));
    await first.waitForFunction(()=>events.includes('draining'));
    assert.deepEqual(await second.evaluate(()=>events),['waiting']);
    await first.evaluate(()=>finishWrite());
    await second.waitForFunction(()=>events.includes('acquired'));
    assert.deepEqual(await first.evaluate(()=>events),['acquired','draining','released']);
    await first.evaluate(()=>owner.open());
    await first.waitForFunction(()=>events.includes('waiting'));
    await second.close();
    await first.waitForFunction(()=>events.filter(value=>value==='acquired').length===2);
  }finally{
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
