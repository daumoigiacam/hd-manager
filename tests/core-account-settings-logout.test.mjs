import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse} from '@babel/parser';
import {transformSync} from 'esbuild';
import {createRequire} from 'node:module';
import {roleDomain as model,roleApplicationSource as source} from '../development/hd-manager/application/tests/helpers/role-permission-domain.mjs';
import {hasCompanySettingsReadAccess,getSettingsReadCollections} from '../development/hd-manager/application/src/services/settingsReadAccess.js';
const require=createRequire(import.meta.url),ast=parse(source,{sourceType:'module',plugins:['jsx']});
function find(root,predicate){if(!root||typeof root!=='object')return; if(predicate(root))return root;
 for(const [key,value]of Object.entries(root)){if(['loc','extra','comments'].includes(key))continue;for(const node of Array.isArray(value)?value:[value]){const result=find(node,predicate);if(result)return result;}}}
const main=find(ast,n=>n.type==='FunctionDeclaration'&&n.id?.name==='MainAppView');
const canAccessNode=find(main,n=>n.type==='VariableDeclarator'&&n.id?.name==='canAccess').init;
const compile=(code,env)=>Function('require',...Object.keys(env),transformSync(code,{loader:'jsx',jsx:'automatic',format:'cjs'}).code)(require,...Object.values(env));
const positions={owner:'Chủ doanh nghiệp',accounting:'Kế toán & nhân sự',sales:'Kinh doanh',driver:'Tài xế',production:'Sản xuất',warehouse:'Cân hàng xuất kho'};
const disabled={rolePermissions:Object.fromEntries(model.ROLE_PERMISSION_DEPARTMENTS.map(r=>[r.key,model.buildPermissionSet([])])),rolePermissionActions:Object.fromEntries(model.ROLE_PERMISSION_DEPARTMENTS.map(r=>[r.key,model.buildPermissionActionSet([])]))};
function context(role,company=disabled){const employee={id:'qa-'+role,position:positions[role]||'',role:role==='owner'?'owner':'employee'};return {employee,currentUser:{...employee,accountType:'employee'},company:{id:'qa',...company}};}
function access(actor){const owner=model.getEmployeeRolePermissionKey(actor.employee,actor.currentUser)==='owner';const hasModule=id=>model.hasCompanyRolePermission(actor,id),hasAction=(id,action)=>model.hasCompanyRolePermissionAction(actor,id,action);
 const canAccess=Function('isEmployeeReviewEnabled','currentCompany','localWorkflowRoutes','isOwnerAccount','isSuperAdmin','hasRoleModuleAccess',`return (${source.slice(canAccessNode.start,canAccessNode.end)});`)(()=>false,actor.company,[],owner,false,hasModule);
 return {canAccess,hasModule,hasAction};}

for(const role of [...Object.keys(positions),'custom','missing-profile'])test(`actual route allows ${role} personal settings without granting company actions`,()=>{
 const actor=context(role),rights=access(actor);assert.equal(rights.canAccess('settings'),true);
 const companyRead=hasCompanySettingsReadAccess(rights);
 assert.deepEqual(getSettingsReadCollections(companyRead,['reward_catalog','zalo_inbox_messages']),role==='owner'?['reward_catalog','zalo_inbox_messages']:[]);
 for(const module of ['orders','payroll','role_permissions','bank_payments'])assert.equal(rights.canAccess(module),role==='owner',module);
 if(role!=='owner')for(const item of model.ROLE_PERMISSION_MODULES)for(const action of model.getRolePermissionActionItems(item))assert.equal(rights.hasAction(item.id,action.id),false,action.id);
});

test('delegated company settings reads retain their exact original access checks',()=>{
 const names=['reward_catalog','promotions','zalo_inbox_messages'];
 for(const role of Object.keys(positions)){const actor=context(role,{}),rights=access(actor);const expected=rights.hasModule('settings')||(rights.hasModule('bank_payments')&&['view_bank_payments','view_customer_bank_accounts','view_bank_transactions'].some(a=>rights.hasAction('bank_payments',a)))||rights.hasAction('payroll','configure_salary_advance_limit');assert.equal(hasCompanySettingsReadAccess(rights),expected);if(expected)assert.equal(getSettingsReadCollections(true,names),names);}
});

test('denied workspace still exposes a working logout action',()=>{
 const node=find(ast,n=>n.type==='FunctionDeclaration'&&n.id?.name==='AccessDeniedView');let calls=0;
 const View=compile(source.slice(node.start,node.end)+'\nreturn AccessDeniedView;',{Lock:()=>null,HDButton:'button'});
 const tree=View({onGoHome:()=>{},onLogout:()=>calls++});const button=find(tree,n=>n.type==='button'&&n.props?.children==='Đăng xuất');assert.ok(button);button.props.onClick();assert.equal(calls,1);
 const render=find(main,n=>n.type==='VariableDeclarator'&&n.id?.name==='renderContent').init;
 let guardedLogouts=0;function count(node){if(!node||typeof node!=='object')return;if(node.type==='JSXOpeningElement'&&node.name?.name==='AccessDeniedView'&&node.attributes.some(a=>a.name?.name==='onLogout'&&a.value?.expression?.name==='onLogout'))guardedLogouts++;for(const [key,value]of Object.entries(node)){if(['loc','extra','comments'].includes(key))continue;if(Array.isArray(value))value.forEach(count);else if(value?.type)count(value);}}count(render);assert.equal(guardedLogouts,2);
});

test('personal settings bypass company reads in subscription activation and readiness gates',()=>{
 const app=source;
 const effect=find(ast,n=>n.type==='CallExpression'&&n.callee?.name==='useModuleNavigationEffect'&&n.arguments[1]?.type==='ArrowFunctionExpression'&&source.slice(n.arguments[1].start,n.arguments[1].end).includes('activateForegroundRealtimeRef.current'));
 assert.ok(effect);let selected;
 const env={firebaseUser:{uid:'staff'},isFirebaseConfigured:true,currentUser:{companyId:'qa',accountType:'employee'},canStartBusinessSubscriptions:()=>true,isCoreDataLoaded:true,startupWorkspaceReady:true,isNativeRuntime:()=>false,localWorkspaceMode:false,offlineWorkspace:{enabled:false},homeReadinessCollections:[],companySettingsReadAccess:false,FOREGROUND_REALTIME_COLLECTIONS_BY_TAB:{settings:['reward_catalog','zalo_inbox_messages']},getSettingsReadCollections,activateForegroundRealtimeRef:{current:names=>{selected=names;}}};
 const bind=()=>Function(...Object.keys(env),`return (${source.slice(effect.arguments[1].start,effect.arguments[1].end)});`)(...Object.values(env));
 bind()('settings');assert.deepEqual(selected,[]);env.companySettingsReadAccess=true;bind()('settings');assert.deepEqual(selected,['reward_catalog','zalo_inbox_messages']);
 assert.match(app,/moduleReadinessCollections=activeTab==='settings'\?getSettingsReadCollections\(companySettingsReadAccess,/);
 assert.match(app,/onSettings=\{\(\)=>setActiveTab\('settings'\)\}/);
});

test('customer settings remain reachable before catalog and financial data finish loading',()=>{
 const customer=fs.readFileSync(new URL('../development/hd-manager/application/src/features/legacy/CustomerPortalView.jsx',import.meta.url),'utf8');
 const parsed=parse(customer,{sourceType:'module',plugins:['jsx']});
 const section=name=>find(parsed,n=>n.type==='VariableDeclarator'&&n.id?.name===name).init;
 const scope=name=>{const node=section(name);return 'return ('+customer.slice(node.start,node.end)+');';};
 let calls=0, selectedTab;
 const renderAccountSecurity=()=> 'account-security-fixture';
 const renderAccount=compile(scope('renderAccount'),{
  renderAccountSecurity,onLogout:()=>calls++,goPortal:tab=>{selectedTab=tab;},
  PortalTitle:'header',PortalRow:'button',getInitials:()=> 'KH',customerName:'Khách thử',customerProfile:{},currentUser:{},
  openCustomerProfileEditor:()=>{},financialValue:()=> '—',formatNumber:String,availableCustomerPoints:0,financialReady:false,
  viewMoney:()=> '—',monthlySales:0,portalPreferences:{},
  Star:'i',Receipt:'i',CalendarDays:'i',FileText:'i',UserCircle:'i',MapPin:'i',Bell:'i',Settings:'i',Gift:'i',
  MessageCircle:'i',WalletCards:'i',
 });
 const renderTab=activeTab=>compile(scope('renderContent'),{activeTab,financialReady:false,renderAccount,renderAccountSecurity})();
 const tree=renderTab('account');
 const logout=find(tree,n=>n.type==='button'&&n.props?.children==='Đăng xuất');
 assert.ok(logout);logout.props.onClick();assert.equal(calls,1);
 const security=find(tree,n=>n.type==='button'&&n.props?.title==='Bảo mật tài khoản');
 assert.ok(security);security.props.onClick();assert.equal(selectedTab,'security');
 assert.equal(renderTab('security'),'account-security-fixture');
 assert.match(customer,/\['home','account','settings','security'\]\.includes\(activeTab\) \|\| catalogState\.status === 'ready'/);
 const missing=customer.slice(customer.indexOf('if (!customerProfile?.id)'),customer.indexOf('const groupedProducts'));
 assert.match(missing||customer,/<button onClick=\{onLogout\}[^>]*>Đăng xuất<\/button>/);
});

test('restored offline and startup error routes retain a logout action without module permission',()=>{
 for(const file of ['RestoredLocalWorkspace.jsx','StartupWorkspaceShell.jsx']){const text=fs.readFileSync(new URL('../development/hd-manager/application/src/layout/'+file,import.meta.url),'utf8');assert.match(text,/<button[^>]*onClick=\{onLogout\}[^>]*>Đăng xuất<\/button>/);}
 const restored=fs.readFileSync(new URL('../development/hd-manager/application/src/layout/RestoredLocalWorkspace.jsx',import.meta.url),'utf8');assert.match(restored,/tab==='settings'.*onClick=\{onLogout\}>Đăng xuất/);
});

test('actual logout handler signs out and clears account and device session for every account type',async()=>{
 const handler=find(ast,n=>n.type==='VariableDeclarator'&&n.id?.name==='handleLogout').init;
 for(const accountType of ['employee','customer','owner','company'])for(const staging of [false,true]){
  const calls=[],env={offlineWorkspace:{controller:{logout:async()=>calls.push('offline')}},readWorkerControllerRef:{current:{clearPersistentCache:async()=>calls.push('cache')}},recordStartupEvent:()=>{},forgetNativeSession:()=>calls.push('device'),suppressBiometricAutoLoginForSession:()=>calls.push('biometric'),biometricVerifiedIdentityRef:{current:accountType},setBiometricUnlockState:()=>{},isVpsStagingMode:staging,getHdConnectStagingApi:()=>({logout:async()=>calls.push('staging')}),clearAppSession:()=>calls.push('session'),setFirebaseUser:value=>calls.push(['firebase',value]),setCurrentUser:value=>calls.push(['user',value]),setCurrentCompany:value=>calls.push(['company',value]),setActiveTab:value=>calls.push(['tab',value]),startIdentityLogoutAudit:async()=>calls.push('audit'),auth:{currentUser:{uid:accountType}},signOut:async()=>calls.push('signOut')};
  const logout=Function(...Object.keys(env),`return (${source.slice(handler.start,handler.end)});`)(...Object.values(env));await logout();
  for(const expected of ['offline','cache','device','biometric','session',staging?'staging':'signOut'])assert.ok(calls.includes(expected),expected);
  for(const key of ['firebase','user','company'])assert.ok(calls.some(value=>Array.isArray(value)&&value[0]===key&&value[1]===null));assert.equal(env.biometricVerifiedIdentityRef.current,'');
 }
});
