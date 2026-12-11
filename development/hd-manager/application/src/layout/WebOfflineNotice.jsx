import React, {useEffect, useState, useSyncExternalStore} from 'react';
import {getNativeStartupController} from '../services/nativeStartupController.js';
import {readWebOfflineStatus, subscribeWebOfflineStatus} from '../services/webOfflineShell.js';

export default function WebOfflineNotice() {
  const status = useSyncExternalStore(subscribeWebOfflineStatus, readWebOfflineStatus, readWebOfflineStatus);
  const controller = getNativeStartupController();
  const {runtime} = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const [pendingRuntime, setPendingRuntime] = useState(null);
  const storageAtRisk = status.persistent === false || status.shell === 'unavailable';

  useEffect(() => {
    setPendingRuntime(null);
    if (!storageAtRisk || !runtime) return;
    let revision = 0;

    function refresh() {
      const requested = ++revision;
      void runtime.repository.hasPendingSync().then(pending => {
        if (requested === revision && runtime.isCurrent()) setPendingRuntime(pending ? runtime : null);
      }).catch(() => {
        if (requested === revision) setPendingRuntime(null);
      });
    }

    const unsubscribe = runtime.subscribe(topic => {
      if (topic === 'outbox') refresh();
    });
    refresh();
    return () => {
      revision++;
      unsubscribe();
    };
  }, [runtime, storageAtRisk]);

  const hasPending = runtime !== null && runtime === pendingRuntime;
  let message = '';
  if (status.shell === 'unavailable') {
    message = hasPending
      ? 'Chưa thể mở lại trang khi mất mạng. Hãy giữ dữ liệu trang cho đến khi đồng bộ xong.'
      : 'Chưa thể mở lại trang khi mất mạng.';
  } else if (status.persistent === false && hasPending) {
    message = 'Có giao dịch chưa đồng bộ. Hãy giữ dữ liệu trang cho đến khi đồng bộ xong.';
  }
  if (!message) return null;

  return <aside role="status" className="border-b border-[var(--hd-line)] bg-[var(--hd-color-warning-surface)] px-3 py-2 text-sm text-[var(--hd-warning)]">{message}</aside>;
}
