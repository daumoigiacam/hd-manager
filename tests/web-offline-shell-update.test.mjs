import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {offlineShellPlugin} from '../development/hd-manager/application/scripts/helpers/offline-shell-plugin.mjs';
import {chromiumLaunchOptions} from './helpers/chromium-launch-options.mjs';

function release(label, waitsForOldTabs = false) {
  const html = '<h1>' + label + '</h1><script>navigator.serviceWorker.register("/offline-shell-sw.js",{updateViaCache:"none"});</script>';
  const assets = new Map([
    ['index.html', html],
    ['assets/' + label + '.js', 'globalThis.reportVersion = "' + label + '";'],
  ]);
  const bundle = Object.fromEntries([...assets].map(([fileName, source]) => [fileName, {type:'asset', fileName, source}]));
  offlineShellPlugin({enabled:true}).generateBundle.call({
    emitFile({fileName, source}) {
      if (waitsForOldTabs) source = source.replace('.then(()=>self.skipWaiting())','');
      assets.set(fileName, source);
    },
  }, {}, bundle);
  return assets;
}

test('a complete update activates with old tabs still open and preserves cached writes and lazy assets', {timeout:45000}, async () => {
  let files = release('old', true);
  const server = createServer((request, response) => {
    const name = new URL(request.url, 'http://localhost').pathname.slice(1) || 'index.html';
    if (!files.has(name)) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader('Cache-Control','no-store');
    response.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':'text/html');
    response.end(files.get(name));
  });
  server.listen(0, '127.0.0.1');
  await once(server,'listening');
  const browser = await chromium.launch(chromiumLaunchOptions());
  try {
    const context = await browser.newContext();
    const url = 'http://127.0.0.1:' + server.address().port;
    const oldTab = await context.newPage();
    await oldTab.goto(url);
    await oldTab.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await oldTab.evaluate(()=>new Promise((resolve,reject)=>{
      const opening=indexedDB.open('local-commands-fixture',1);
      opening.onupgradeneeded=()=>opening.result.createObjectStore('commands');
      opening.onerror=()=>reject(opening.error);
      opening.onsuccess=()=>{
        const db=opening.result,tx=db.transaction('commands','readwrite');
        tx.objectStore('commands').put({state:'PENDING_SYNC'},'local-1');
        tx.oncomplete=()=>{db.close();resolve();};
        tx.onerror=()=>reject(tx.error);
      };
    }));

    files = release('new');
    await oldTab.evaluate(async()=>{
      window.originalController = navigator.serviceWorker.controller;
      const registration = await navigator.serviceWorker.getRegistration();
      await registration.update();
    });
    await oldTab.waitForFunction(()=>navigator.serviceWorker.controller!==window.originalController);
    assert.equal(await oldTab.getByRole('heading').innerText(),'old');
    assert.match(await oldTab.evaluate(async()=>await (await fetch('/assets/old.js')).text()),/old/);

    const newTab = await context.newPage();
    await newTab.goto(url);
    assert.equal(await newTab.getByRole('heading').innerText(),'new');
    await context.setOffline(true);
    await newTab.reload();
    assert.equal(await newTab.getByRole('heading').innerText(),'new');
    const pending = await newTab.evaluate(()=>new Promise((resolve,reject)=>{
      const opening=indexedDB.open('local-commands-fixture');
      opening.onerror=()=>reject(opening.error);
      opening.onsuccess=()=>{
        const db=opening.result,request=db.transaction('commands').objectStore('commands').get('local-1');
        request.onsuccess=()=>{db.close();resolve(request.result);};
        request.onerror=()=>reject(request.error);
      };
    }));
    assert.deepEqual(pending,{state:'PENDING_SYNC'});
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});

