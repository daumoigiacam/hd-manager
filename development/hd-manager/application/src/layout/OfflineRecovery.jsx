import React,{useEffect,useState} from 'react';
import {useNativeOfflineWorkspace} from '../services/useNativeOfflineWorkspace.js';
import {AppShell} from './AppShell.jsx';
import {OfflineTabWorkspace} from './StartupWorkspaceShell.jsx';

const loadAuth=()=>import('../services/firebaseClientRuntime.js').then(value=>value.auth);

export default function OfflineRecovery(){
  const {runtime,online,settled,error,tabWait,openInThisTab}=useNativeOfflineWorkspace(loadAuth);
  const [pending,setPending]=useState(null);
  useEffect(()=>{
    setPending(null);
    if(!runtime)return;
    let revision=0;
    const refresh=async()=>{
      const ticket=++revision;
      try{
        const [count,willSync]=await Promise.all([runtime.repository.countPending(),runtime.repository.hasPendingSync()]);
        if(ticket===revision&&runtime.isCurrent())setPending({runtime,count,willSync});
      }catch{
        if(ticket===revision&&runtime.isCurrent())setPending({runtime,unavailable:true});
      }
    };
    const unsubscribe=runtime.subscribe(topic=>{if(topic==='outbox')void refresh();});
    void refresh();
    return()=>{revision++;unsubscribe();};
  },[runtime]);
  if(tabWait)return <OfflineTabWorkspace tabWait={tabWait} openInThisTab={openInThisTab}/>;
  const result=pending?.runtime===runtime?pending:null;
  return <AppShell><main className="hd-content"><section className="hd-instant-home">
    <h1>Đồng bộ giao dịch cũ</h1>
    <p>Hàng chờ được đọc trên trình duyệt và tài khoản đã tạo giao dịch.</p>
    {!online?<p role="status">Kết nối mạng để gửi các giao dịch đang chờ.</p>:null}
    {error?<p role="alert">{error}</p>:null}
    {settled&&!runtime&&!error?<p role="status">Hãy đăng nhập HD Manager trên trình duyệt này rồi mở lại trang đồng bộ.</p>:null}
    {runtime&&!result?<p role="status">Đang kiểm tra hàng chờ…</p>:null}
    {result?.unavailable?<p role="alert">Chưa đọc được hàng chờ. Hãy tải lại trang đồng bộ.</p>:null}
    {result?.count===0?<p role="status">Không còn giao dịch chờ xử lý.</p>:null}
    {result?.count>0?<p role="status">Còn {result.count} giao dịch {result.willSync?'chưa hoàn tất':'cần đối chiếu'}.</p>:null}
    {result?.willSync&&online?<button type="button" className="hd-instant-report-link" onClick={()=>runtime.notifySync()}>Đồng bộ ngay</button>:null}
    <a className="hd-instant-report-link" href="/">Về HD Manager</a>
  </section></main></AppShell>;
}
