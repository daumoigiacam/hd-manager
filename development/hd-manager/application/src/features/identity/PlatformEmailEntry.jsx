import React, {lazy,Suspense,useMemo,useState} from 'react';
import {getApps,initializeApp} from 'firebase/app';
import {getAuth,initializeAuth,inMemoryPersistence,signInWithCustomToken,signOut,connectAuthEmulator} from 'firebase/auth';
import {ShieldCheck} from 'lucide-react';
import {resolveFirebaseRuntimeConfig} from '@hd/firebase-runtime';
import {getFirebaseEmulatorConfig,getFirebaseFunctionsOrigin} from '../../config/firebase-endpoints.js';
import {AppShell} from '../../layout/AppShell.jsx';
import {createServiceBillingRequest} from '../service-billing/serviceBillingClient.js';
import '../service-billing/service-billing.css';

const AdminWorkspace = lazy(() => import('../service-billing/AccountAdminWorkspace.jsx'));
const email = 'admin@hdconnect.net';
const authName = 'hd-platform-email-admin';
const sessionMs = 60 * 60 * 1000;

function getPlatformAuth(){
  const existing = getApps().find(app => app.name===authName);
  if(existing) return getAuth(existing);
  const config = resolveFirebaseRuntimeConfig();
  const auth = initializeAuth(initializeApp(config,authName),{persistence:inMemoryPersistence});
  const emulator = getFirebaseEmulatorConfig(config.projectId);
  if(emulator) connectAuthEmulator(auth,`http://${emulator.host}:${emulator.authPort}`,{disableWarnings:true});
  return auth;
}

async function platformRequest(action,fields={}){
  const origin=getFirebaseFunctionsOrigin(resolveFirebaseRuntimeConfig().projectId);
  const response=await fetch(origin+'/platformAdminEmailAuth',{
    method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(20000),
  });
  const result=await response.json().catch(()=>null);
  if(!response.ok||result?.success!==true) throw new Error(result?.message||'Chưa thể xác minh quản trị. Hãy thử lại.');
  return result;
}

export default function PlatformEmailEntry({setupToken}){
  const [user,setUser]=useState(null);
  const [open,setOpen]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [invite,setInvite]=useState(setupToken);
  const request=useMemo(()=>createServiceBillingRequest(async()=>{
    const auth=getPlatformAuth();
    if(!user||auth.currentUser!==user) return null;
    const token=await user.getIdTokenResult();
    if(Date.now()-Date.parse(token.authTime)>=sessionMs) throw new Error('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.');
    return token.token;
  },{platformEmail:true}),[user]);

  async function authenticate(){
    if(pending)return;
    setPending(true);
    setError('');
    try{
      const {startAuthentication,startRegistration}=await import('@simplewebauthn/browser');
      const action=invite?'setup':'login';
      const fields=invite?{token:invite}:{};
      const challenge=await platformRequest(action+'-options',fields);
      const options={optionsJSON:challenge.options};
      const response=await (invite?startRegistration(options):startAuthentication(options));
      const session=await platformRequest(action+'-verify',{...fields,challengeId:challenge.challengeId,response});
      if(!session.customToken) throw new Error('Phiên quản trị chưa được tạo.');
      setUser((await signInWithCustomToken(getPlatformAuth(),session.customToken)).user);
      setInvite('');
    }catch(cause){
      setError(cause.name==='NotAllowedError'?'Thao tác passkey đã dừng. Bạn có thể thử lại.':(cause.message||'Không thể dùng passkey trên thiết bị này.'));
    }finally{setPending(false);}
  }

  if(user&&open)return <Suspense fallback={<p role="status">Đang mở Quản trị tài khoản…</p>}>
    <AdminWorkspace request={request} onExit={()=>setOpen(false)} />
  </Suspense>;

  const title=user?'Trang chủ':invite?'Thiết lập quản trị nền tảng':'Đăng nhập quản trị nền tảng';
  return <AppShell className="hd-app">
    <header className="hd-header"><h1 className="px-4 py-3 text-lg font-bold">{title}</h1></header>
    <main className="hd-content">
      <section className="mx-auto mt-5 max-w-lg space-y-4 px-4" aria-label={title}>
        <p>{email}</p>
        {!user&&invite&&<p>Sau khi xác minh email trong thư Firebase, hãy tạo passkey trên thiết bị này.</p>}
        {error&&<p role="alert">{error}</p>}
        {user
          ? <button type="button" className="sc-launch" onClick={()=>setOpen(true)}><ShieldCheck size={19} aria-hidden="true"/>Quản trị tài khoản</button>
          : <button type="button" className="sc-launch" disabled={pending} onClick={()=>void authenticate()}>{pending?'Đang xác minh…':invite?'Tạo passkey':'Đăng nhập bằng passkey'}</button>}
        {user&&<button type="button" onClick={()=>void signOut(getPlatformAuth()).then(()=>{setUser(null);setError('');})}>Đăng xuất</button>}
      </section>
    </main>
    <footer className="hd-footer"><a className="flex items-center justify-center p-4" href="/">Về HD Manager</a></footer>
  </AppShell>;
}
