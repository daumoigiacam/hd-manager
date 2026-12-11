import React, {lazy, Suspense, useEffect, useMemo, useState, useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {onIdTokenChanged} from 'firebase/auth';
import {ShieldAlert} from 'lucide-react';
import {runtimeOnline} from '../../services/nativeConnectivity.js';
import {createServiceBillingRequest} from './serviceBillingClient.js';
import './service-billing.css';

const AccountAdminWorkspace = lazy(() => import('./AccountAdminWorkspace.jsx'));

function subscribeConnectivity(listener) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export default function AccountAdminHomeAction({principalId, companyId, nav}) {
  const online = useSyncExternalStore(subscribeConnectivity, runtimeOnline, runtimeOnline);
  const [authority, setAuthority] = useState(null);
  const [openFor, setOpenFor] = useState(null);

  useEffect(() => {
    if (!online || !principalId || !companyId) return;
    let active = true;
    let revision = 0;
    let stop = () => {};
    import('../../services/firebaseClientRuntime.js').then(({auth}) => {
      if (!active || !auth) return;
      stop = onIdTokenChanged(auth, user => {
        const requested = ++revision;
        if (!user || user.isAnonymous || user.uid !== principalId) {
          setAuthority(null);
          setOpenFor(null);
          return;
        }
        user.getIdTokenResult().then(({claims}) => {
          if (!active || requested !== revision || auth.currentUser !== user) return;
          if (claims.platformAdmin === true && claims.accountType === 'employee' && claims.companyId === companyId) {
            setAuthority({user, companyId});
          } else {
            setAuthority(null);
            setOpenFor(null);
          }
        }).catch(() => {
          if (active && requested === revision) {
            setAuthority(null);
            setOpenFor(null);
          }
        });
      });
    }).catch(() => {});
    return () => {
      active = false;
      stop();
      setAuthority(null);
      setOpenFor(null);
    };
  }, [companyId, online, principalId]);

  const authorizedUser = authority && authority.companyId === companyId ? authority.user : null;
  const request = useMemo(() => createServiceBillingRequest(async () => {
    const {auth} = await import('../../services/firebaseClientRuntime.js');
    if (!runtimeOnline() || !authorizedUser || auth?.currentUser !== authorizedUser) return null;
    return authorizedUser.getIdToken();
  }), [authorizedUser]);

  if (!online || authorizedUser?.uid !== principalId || !principalId) return null;
  const close = () => setOpenFor(null);
  const navigate = Object.fromEntries(Object.entries(nav).map(([page, action]) =>
    [page, action && (() => { close(); action(); })]));
  return <>
    <button type="button" className="sc-launch" onClick={() => setOpenFor(authorizedUser)}>
      <ShieldAlert size={19} aria-hidden="true" />Quản trị tài khoản
    </button>
    {openFor === authorizedUser && createPortal(
      <Suspense fallback={null}>
        <AccountAdminWorkspace request={request} onExit={close} nav={navigate} />
      </Suspense>,
      document.body
    )}
  </>;
}

