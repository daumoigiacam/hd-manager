import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {chromiumLaunchOptions} from '../helpers/chromium-launch-options.mjs';

const require=createRequire(import.meta.url);
const {EMAIL,ENROLLMENT,PROOF_UID,ADMIN_UID,createPlatformAdminEmail,sendFirebaseVerification}=require('../../functions/platformAdminEmail');
const {memoryStore}=require('../helpers/passkey-store.cjs');
let bundleSource='';
const server=createServer((request,response)=>{
  if(request.url==='/entry.js'){
    response.setHeader('Content-Type','text/javascript; charset=utf-8');
    response.end(bundleSource);
  }else{
    response.setHeader('Content-Type','text/html; charset=utf-8');
    response.end('<!doctype html><html lang="vi"><head><meta charset="UTF-8"></head><body><div id="root"></div><script src="/entry.js"></script></body></html>');
  }
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://localhost:'+server.address().port;
const app='development/hd-manager/application/src/features/identity/PlatformEmailEntry.jsx';
const db=memoryStore({[ENROLLMENT]:{email:EMAIL,status:'requested',apiKey:'AIza'+'x'.repeat(35)}});
let currentTime=Date.now(), verified=false, deliveries=0, proofExists=false, continueUrl, lastToken;
const auth={
  async getUserByEmail(email){
    assert.equal(email,EMAIL);
    if(!proofExists)throw Object.assign(Error('test account missing'),{code:'auth/user-not-found'});
    return this.getUser(PROOF_UID);
  },
  async createUser({uid,email}){assert.equal(uid,PROOF_UID);assert.equal(email,EMAIL);proofExists=true;return this.getUser(uid);},
  async getUser(uid){assert.equal(uid,PROOF_UID);return {uid,email:EMAIL,emailVerified:verified};},
  async createCustomToken(uid,claims){
    if(uid===PROOF_UID){assert.equal(claims,undefined);return 'proof-only';}
    assert.equal(uid,ADMIN_UID);
    assert.deepEqual(Object.keys(claims),['hdPlatformEmailAdmin']);
    lastToken={uid,...claims,auth_time:Math.floor(currentTime/1000),firebase:{sign_in_provider:'custom'}};
    return 'test-only-platform-token';
  },
  async verifyIdToken(token,revoked){assert(revoked);return token==='test-only-platform-token'?lastToken:{uid:PROOF_UID};},
};
const service=createPlatformAdminEmail({db,auth,origin,now:()=>currentTime,send:async request=>{
  await sendFirebaseVerification({...request,fetchImpl:async (url,options)=>{
    const body=JSON.parse(options.body);
    if(url.includes('signInWithCustomToken')){
      assert.equal(body.token,'proof-only');return Response.json({idToken:'limited-proof'});
    }
    assert.equal(body.requestType,'VERIFY_EMAIL');
    assert.equal(body.idToken,'limited-proof');
    assert(!body.returnOobLink);
    continueUrl=body.continueUrl;
    deliveries++;
    return Response.json({email:EMAIL});
  }});
}});
await Promise.all([service.deliver(),service.deliver()]);
assert.equal(deliveries,1);
assert.equal(db.rows.get(ENROLLMENT).status,'sent');
const link=new URL(continueUrl), token=link.hash.slice(1);
assert.equal(link.origin,origin);
assert.equal(link.searchParams.get('quan-tri'),'1');
assert(!JSON.stringify(db.rows.get(ENROLLMENT)).includes(token));
const call=(action,fields={},source=origin)=>service.operation({action,...fields},source,'qa');
await assert.rejects(call('setup-options',{token},'https://other.invalid'),{statusCode:403});
await assert.rejects(call('setup-options',{token:'a'.repeat(43)}),{statusCode:401});
await assert.rejects(service.verifyAdmin('proof-only'),{statusCode:403});
await assert.rejects(call('setup-options',{token}),{statusCode:403});
assert.equal(lastToken,undefined);
assert.equal(db.rows.get(ENROLLMENT).activatedAt,undefined);
verified=true;

const stub={
  'firebase/auth':"export const initializeAuth=app=>app.auth;export const getAuth=app=>app.auth;export const inMemoryPersistence={};export const connectAuthEmulator=()=>{};export async function signInWithCustomToken(auth,token){if(token!=='test-only-platform-token')throw Error('Invalid test token');const user={getIdTokenResult:async()=>({token,authTime:new Date().toUTCString()})};auth.currentUser=user;return {user};}export async function signOut(auth){auth.currentUser=null;}",
  'firebase/app':"const apps=[];export const getApps=()=>apps;export const initializeApp=(_config,name)=>{const app={name,auth:{}};apps.push(app);return app;};",
  '@hd/firebase-runtime':"export const resolveFirebaseRuntimeConfig=()=>({projectId:'demo-platform-admin'});",
};
const bundle=await build({
  stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import Screen from './${app}';createRoot(document.getElementById('root')).render(<Screen setupToken={location.hash.slice(1)}/>);`,
    loader:'jsx',resolveDir:process.cwd()},
  define:{'import.meta.env':JSON.stringify({MODE:'production',VITE_FIREBASE_PROJECT_ID:'demo-platform-admin'})},
  bundle:true,jsx:'automatic',write:false,format:'iife',loader:{'.css':'empty'},
  plugins:[{name:'qa-auth-boundary',setup(b){
    // CI also installs the canonical application's dependencies. Resolve
    // React and its renderer once, even when that install has its own copy.
    b.onResolve({filter:/^(react(?:\/jsx(?:-dev)?-runtime)?|react-dom(?:\/client)?)$/},args=>({path:require.resolve(args.path)}));
    b.onResolve({filter:/^(firebase\/(app|auth)|@hd\/firebase-runtime)$/},args=>({path:args.path,namespace:'qa'}));
    b.onResolve({filter:/AccountAdminWorkspace\.jsx$/},()=>({path:'workspace',namespace:'qa'}));
    b.onLoad({filter:/.*/,namespace:'qa'},args=>({loader:'jsx',resolveDir:process.cwd(),contents:stub[args.path]||`import React,{useEffect,useState} from 'react';export default function Workspace({request}){const [text,setText]=useState('');useEffect(()=>{request('admin','list').then(x=>setText(x.label));},[request]);return <h2>{text}</h2>;}`}));
  }}],
});
bundleSource=bundle.outputFiles[0].text;
const browser=await chromium.launch(chromiumLaunchOptions());
const page=await browser.newPage({viewport:{width:390,height:844}});
const pageErrors=[];
page.on('pageerror',error=>pageErrors.push(error.message));
try {
  const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'POST, OPTIONS'};
  await page.route('**/*', async route=>{
    const request=route.request();
    if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:cors,body:''});
    if(request.url().endsWith('/platformAdminEmailAuth')){
      let data,status=200;
      try {const {action,...fields}=request.postDataJSON();data=await call(action,fields);}
      catch(error){status=error.statusCode||500;data={success:false,message:error.message};}
      return route.fulfill({status,headers:cors,json:data});
    }
    if(request.url().endsWith('/accountServiceBilling')){
      const body=request.postDataJSON();
      assert.deepEqual(body,{scope:'admin',action:'list',platformEmail:true});
      assert.equal((await service.verifyAdmin(request.headers().authorization)).platformEmail,true);
      return route.fulfill({headers:cors,json:{success:true,label:'Danh sách công ty kiểm thử'}});
    }
    if(request.url().startsWith(origin+'/'))return route.continue();
    return route.abort();
  });
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
  await page.goto(continueUrl);
  const resultDir=process.env.HD_PLATFORM_EMAIL_TEST_RESULTS;
  if(resultDir){await fs.mkdir(resultDir,{recursive:true});await page.getByRole('button',{name:'Tạo passkey'}).waitFor();await page.screenshot({path:path.join(resultDir,'platform-email-setup-390.png')});}
  assert.equal(await page.getByRole('button',{name:'Quản trị tài khoản'}).count(),0);
  await page.getByRole('button',{name:'Tạo passkey'}).click();
  await page.getByRole('heading',{name:'Trang chủ'}).waitFor();
  if(resultDir)await page.screenshot({path:path.join(resultDir,'platform-email-home-390.png')});
  assert.equal(db.rows.get(ENROLLMENT).status,'active');
  assert.equal(db.rows.get(ENROLLMENT).tokenHash,null);
  await assert.rejects(call('setup-options',{token}),{statusCode:401});
  await page.getByRole('button',{name:'Quản trị tài khoản'}).click();
  await page.getByRole('heading',{name:'Danh sách công ty kiểm thử'}).waitFor();

  await page.goto(origin+'/?quan-tri=1');
  assert.equal(await page.getByRole('button',{name:'Quản trị tài khoản'}).count(),0);
  await page.getByRole('button',{name:'Đăng nhập bằng passkey'}).click();
  await page.getByRole('button',{name:'Quản trị tài khoản'}).waitFor();
  const active=db.rows.get(ENROLLMENT);
  db.rows.set(ENROLLMENT,{...active,status:'revoked'});
  await assert.rejects(service.verifyAdmin('Bearer test-only-platform-token'),{statusCode:403});
  db.rows.set(ENROLLMENT,active);
  verified=false;
  await assert.rejects(service.verifyAdmin('Bearer test-only-platform-token'),{statusCode:403});
  verified=true;
  currentTime+=3600001;
  await assert.rejects(service.verifyAdmin('Bearer test-only-platform-token'),{statusCode:403});
  console.log('PASS: exact recipient, unverified denial, real WebAuthn activation and sign-in, single-use invitation, Home CTA, revocation and expiry.');
}catch(error){
  console.error(JSON.stringify({pageErrors,visibleText:await page.locator('body').innerText().catch(()=>'')}));
  throw error;
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
