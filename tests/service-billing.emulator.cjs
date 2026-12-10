const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const admin = require('../functions/node_modules/firebase-admin');
const { createServiceBilling } = require('../functions/serviceBilling');
const { createIdentityCenter } = require('../functions/identityCenter');
const { monthKey } = require('../functions/serviceBillingDomain');

const projectId='demo-hd-manager-service', appId='hd-manager-local';
const endpoint='http://127.0.0.1:25012/'+projectId+'/us-central1/accountServiceBilling';
const authOrigin='http://127.0.0.1:29198';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:28184'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:29198'){
  throw Error('This test writes only to the isolated service billing emulators.');
}
admin.initializeApp({projectId});
const db=admin.firestore();
const business=collection=>db.collection('artifacts/'+appId+'/public/data/'+collection);
const tenant=(id,name)=>({id,companyId:id,name,createdAtIso:iso(-96),serviceUsageStartedAt:iso(-24),serviceUsageCompleteSinceSignup:true});
const iso=hours=>new Date(Date.now()+hours*3600000).toISOString();
const owner=(companyId,id,phone,platformAdmin=false)=>({identityId:'service_'+id,id:'service_'+id,appUserId:id,companyId,accountType:'employee',role:'super_admin',
  status:'active',phone,phoneNormalized:phone,name:id==='admin'?'Quản trị HD':'Chủ Công ty',...(platformAdmin?{platformAdmin:true}:{})});
const people={
  admin:owner('demo-platform','admin','0989000001',true),
  owner:owner('demo-pro','owner','0989000002'),
  outsider:owner('demo-basic','outsider','0989000003'),
  staff:{...owner('demo-pro','staff','0989000004'),role:'employee',name:'Kế toán Demo'},
};
const authClaims=({status,phoneNormalized,id,...claims})=>claims;
const uid=identity=>'identity_'+identity.identityId;

async function customToken(name){
  return admin.auth().createCustomToken(uid(people[name]),authClaims(people[name]));
}
async function idToken(name){
  const response=await fetch(authOrigin+'/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo', {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:await customToken(name),returnSecureToken:true})
  });
  const json=await response.json();
  assert(json.idToken,JSON.stringify(json));
  return json.idToken;
}
async function call(token, scope, action, fields, status=200){
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({scope,action,...fields})});
  const json=await response.json();
  assert.equal(response.status,status,action+' '+JSON.stringify(json));
  return json;
}

async function seed(){
  const companies=[
    [tenant('demo-platform','ĐMGC HD'),people.admin],
    [tenant('demo-pro','Công ty Gia cầm Xanh'),people.owner],
    [tenant('demo-basic','Công ty Cánh Đồng'),people.outsider],
    [{...tenant('demo-trial','Công ty Hạt Nắng'),status:'trial',expiresAt:iso(14*24)},null],
    [{...tenant('demo-locked','Công ty Tre Việt'),serviceAccountLocked:true},null],
    [{...tenant('demo-spam','Công ty Chưa hoạt động'),serviceReviewState:'suspect'},null],
  ];
  for(const [company,identity] of companies){
    await business('companies').doc(company.id).set({...company,ownerName:identity?.name||'',ownerPhone:identity?.phone||'',
      ownerIdentityId:identity?.identityId||'',...(company.id==='demo-pro'?{employeeRolePermissions:{staff:{billing:true}},employeeRolePermissionActions:{staff:{billing:{view_billing:true,manage_billing:false}}}}:{})});
  }
  for(const identity of Object.values(people)){
    await db.collection('identity_accounts').doc(identity.identityId).set(identity);
    await business('employees').doc(identity.appUserId).set({id:identity.appUserId,companyId:identity.companyId,role:identity.role,name:identity.name,
      position:identity.role==='employee'?'Kế toán & nhân sự':'Chủ doanh nghiệp',phone:identity.phone});
  }
  await business('customers').doc('c1').set({id:'c1',companyId:'demo-pro',name:'Khách Demo',phone:'0989000009'});
}
async function verifyRegistrationDeviceLimit(){
  const appId='hd-service-device-test';
  const center=createIdentityCenter({db,admin,getAppId:()=>appId});
  const options={companyName:'HD Device QA',ownerName:'Người thử',password:'SandboxOnly2026',device:{deviceId:crypto.randomUUID()},appId};
  await db.doc('artifacts/'+appId+'/serviceBillingSettings/antiSpam').set({deviceLimitEnabled:true,deviceLimit:1});
  async function proof(){
    const phone='090'+crypto.randomInt(1000000,9999999);
    const rest=async (action,fields)=>{
      const response=await fetch(authOrigin+'/identitytoolkit.googleapis.com/v1/accounts:'+action+'?key=demo',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fields),
      });
      const payload=await response.json();
      assert.equal(response.status,200,JSON.stringify(payload.error));
      return payload;
    };
    const {sessionInfo}=await rest('sendVerificationCode',{phoneNumber:'+84'+phone.slice(1)});
    const codes=await (await fetch(authOrigin+'/emulator/v1/projects/'+projectId+'/verificationCodes')).json();
    const code=codes.verificationCodes.find(row=>row.sessionInfo===sessionInfo)?.code;
    assert(code);
    const result=await rest('signInWithPhoneNumber',{sessionInfo,code});
    return {phone,smsToken:result.idToken};
  }
  const trials=await Promise.all([proof(),proof()]);
  const results=await Promise.allSettled(trials.map(proof=>center.registerCompany({...options,...proof})));
  assert.equal(results.filter(row=>row.status==='fulfilled').length,1);
  assert.equal(results.find(row=>row.status==='rejected').reason.statusCode,429);
  const used=trials[results.findIndex(row=>row.status==='fulfilled')];
  await assert.rejects(center.checkRegistrationPhone({phone:used.phone,appId}),{statusCode:409});
  const companyId=results.find(row=>row.status==='fulfilled').value.company.id;
  const company=(await db.doc('artifacts/'+appId+'/public/data/companies/'+companyId).get()).data();
  assert.equal(company.status,'trial');
  assert(company.serviceGraceUntil.toMillis()>Date.now()+20*86400000);
}
async function main(){
  await seed();
  const [platform,buyer,other,staff]=await Promise.all(Object.keys(people).map(idToken));
  const asAdmin=(action,fields,status)=>call(platform,'admin',action,fields,status);
  const companyId='demo-pro';
  const receipt='qa-'+require('node:crypto').randomUUID();
  await call(buyer,'admin','list',{},403);
  await call(other,'admin','detail',{companyId},403);
  await asAdmin('initialize',{});
  await asAdmin('save-payment-account',{transfer:{bankId:'STB',accountNumber:'1234567890',accountName:'HD DEMO'}});
  let list=await asAdmin('list',{});
  assert.equal(list.rows.length,6);
  assert.equal(list.rows.find(row=>row.id==='demo-locked').status,'locked');
  let detail=await asAdmin('detail',{companyId});
  assert.equal(detail.ownerPhone,'0989000002');
  assert.equal(detail.staffCount,2);
  const found=await asAdmin('lookup',{phone:'0989000002'});
  assert.deepEqual(found.rows.map(row=>row.id),[companyId]);
  const diagnostic=await asAdmin('diagnostics',{});
  assert(diagnostic.issues.suspect.some(row=>row.companyId==='demo-spam'));
  const prep=await asAdmin('settings',{});
  await asAdmin('save-policy',{policy:{...prep.policy,flagDays:8}});
  await asAdmin('save-policy',{policy:{...prep.policy,flagDays:0}},400);
  const verified=await call(staff,'billing','overview',{companyId:'demo-basic'});
  assert.equal(verified.id,companyId);
  await call(staff,'billing','select-plan',{planId:'pro',cycle:'month'},403);
  await asAdmin('apply-subscription',{companyId,planId:'basic',months:1});
  const preview=await call(buyer,'billing','overview',{companyId});
  assert.equal(preview.subscription.planId,'basic');
  assert.equal(preview.catalog.length,4);
  await call(buyer,'billing','save-invoice-profile',{profile:{name:'Công ty Gia cầm Xanh',email:'demo@example.test'}});
  const invoice=(await call(buyer,'billing','select-plan',{planId:'pro',cycle:'month'})).invoice;
  assert(invoice.total<=250000&&invoice.total>249000);
  assert.equal((await call(buyer,'billing','select-plan',{planId:'pro',cycle:'month'})).invoice.id,invoice.id);
  await asAdmin('record-payment',{companyId,invoiceId:invoice.id,amount:invoice.total-1,receipt},400);
  assert.equal((await call(buyer,'billing','overview',{})).subscription.planId,'basic');
  await asAdmin('record-payment',{companyId,invoiceId:invoice.id,amount:invoice.total,receipt});
  const activated=await call(buyer,'billing','overview',{});
  assert.equal(activated.subscription.planId,'pro');
  assert.equal(activated.invoices.find(item=>item.id===invoice.id).status,'paid');
  assert.equal((await asAdmin('record-payment',{companyId,invoiceId:invoice.id,amount:invoice.total,receipt})).alreadyPaid,true);
  const pending=await call(buyer,'billing','select-plan',{planId:'basic',cycle:'month'});
  assert.equal(pending.pending.kind,'defer');
  assert.equal((await call(buyer,'billing','overview',{})).subscription.planId,'pro');
  const service=createServiceBilling({db,admin,identityCenter:createIdentityCenter({db,admin,getAppId:()=>appId}),appId});
  const usageRef=db.doc('artifacts/'+appId+'/serviceBillingAccounts/'+companyId+'/usage/'+monthKey());
  const initialUsage=(await usageRef.get()).data()?.orders||0;
  const orderId='service-qa-'+require('node:crypto').randomUUID();
  await Promise.all(Array.from({length:3},()=>service.track('orders',{companyId},orderId,new Date().toISOString(),false)));
  assert.equal((await usageRef.get()).data().orders,initialUsage+1);
  const scheduled=createServiceBilling({db,admin,identityCenter:createIdentityCenter({db,admin,getAppId:()=>appId}),appId,
    now:()=>new Date(new Date(activated.subscription.periodEnd).getTime()-7*86400000)});
  await scheduled.daily();
  await scheduled.daily();
  const notices=await business('notifications').where('companyId','==',companyId).get();
  assert.equal(notices.docs.filter(doc=>doc.data().type==='service_renewal_reminder').length,1);
  await asAdmin('lock',{companyId});
  await call(buyer,'billing','save-invoice-profile',{profile:{name:'test'}},403);
  await asAdmin('unlock',{companyId});
  await asAdmin('archive',{companyId,confirmation:'sai'},400);
  detail=await asAdmin('detail',{companyId});
  assert(detail.history.some(row=>row.action==='record-payment'));
  assert(detail.history.some(row=>row.action==='lock'));
  // Exercise Firestore Rules using signed user and comparison project.
  const access=url=>fetch('http://127.0.0.1:28184/v1/projects/'+projectId+'/databases/(default)/documents/'+url,{
    headers:{Authorization:'Bearer '+buyer},
  });
  const path='artifacts/'+appId;
  assert.equal((await access(path+'/public/data/companies/'+companyId)).status,200);
  assert.equal((await access(path+'/public/data/companies/demo-basic')).status,403);
  assert.equal((await access(path+'/serviceBillingAccounts/'+companyId)).status,403);
  await asAdmin('lock',{companyId});
  assert.equal((await access(path+'/public/data/companies/'+companyId)).status,403);
  await asAdmin('unlock',{companyId});
  await verifyRegistrationDeviceLimit();
  console.log('PASS authenticated HTTP, payment and usage idempotency, renewal reminders, OTP registration and device limits, tenant rules and lock.');
}
if(require.main===module)main().finally(()=>admin.app().delete()).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={seed,customToken,idToken,call,people};
