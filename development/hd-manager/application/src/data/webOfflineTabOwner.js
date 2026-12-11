// The encrypted grant and queued writes are shared by tabs of this origin.
export function createWebOfflineTabOwner({projectId,onAcquire,onWait,onYield,onError}){
  const lockName='hd-offline-workspace:'+projectId;
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel(lockName):null;
  let pending=null,release=null,yielding=null,closed=false;
  const ask=()=>channel?.postMessage({type:'open-workspace'});
  function relinquish(){
    pending?.abort();
    if(!release)return Promise.resolve();
    if(!yielding){
      const finish=release;
      yielding=Promise.resolve().then(onYield).finally(()=>{
        release=null;yielding=null;finish();
      });
    }
    return yielding;
  }
  function open(force=false){
    if(closed)return;
    if(yielding){void yielding.then(()=>open(force)).catch(onError);return;}
    if(release)return;
    if(pending){if(force)ask();return;}
    const request=new AbortController();
    pending=request;
    const hold=()=>new Promise((resolve,reject)=>{
      release=resolve;
      pending=null;
      try{onAcquire();}catch(error){release=null;reject(error);}
    });
    void navigator.locks.request(lockName,{ifAvailable:true},lock=>{
      if(lock&&!request.signal.aborted)return hold();
    }).then(()=>{
      if(pending!==request||request.signal.aborted)return;
      onWait();
      if(force)ask();
      return navigator.locks.request(lockName,{signal:request.signal},hold);
    }).catch(error=>{if(!request.signal.aborted)onError(error);})
      .finally(()=>{if(pending===request)pending=null;});
  }
  if(channel)channel.onmessage=({data})=>{
    if(data?.type==='open-workspace'&&release){
      void relinquish().catch(onError);
    }
  };
  return Object.freeze({
    open,
    pause:relinquish,
    close(){closed=true;channel?.close();return relinquish();},
  });
}
