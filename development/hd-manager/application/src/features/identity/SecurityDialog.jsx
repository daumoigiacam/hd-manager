import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function SecurityDialog({ title, busy, onClose, children, externalChallenge = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const viewport = window.visualViewport;
    const resize = () => {
      dialog.style.maxHeight = `${Math.max(120, (viewport?.height || window.innerHeight) - 24)}px`;
      dialog.style.top = `${(viewport?.offsetTop || 0) + 12}px`;
    };
    resize();
    if (externalChallenge) dialog.show();
    else dialog.showModal();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      dialog.close();
    };
  }, [externalChallenge]);
  return createPortal(<>
    {externalChallenge && <div className="hs-challenge-backdrop" aria-hidden="true" />}
    <dialog ref={ref} className={externalChallenge ? 'hs-dialog hs-external-challenge' : 'hs-dialog'} aria-labelledby="security-dialog-title"
    onKeyDown={event => { if (externalChallenge && event.key === 'Escape' && !busy) onClose(); }}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    style={{ position: 'fixed', margin: '0 auto', width: 'calc(100% - 24px)', maxWidth: 480, overflowY: 'auto', border: 0, borderRadius: 22, padding: 20 }}>
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 id="security-dialog-title" className="text-base font-semibold">{title}</h2>
      <button type="button" aria-label="Đóng" title="Đóng" disabled={busy} onClick={onClose} className="p-2"><X size={20} /></button>
    </div>
    {children}
  </dialog></>, document.body);
}
