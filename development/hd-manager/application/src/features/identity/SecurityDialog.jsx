import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AuthBack } from './HdLoginReference.jsx';

export default function SecurityDialog({ title, busy, onClose, children, externalChallenge = false, screen, header }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const viewport = window.visualViewport;
    const resize = () => {
      const height = viewport?.height || window.innerHeight;
      dialog.style.setProperty('--hs-viewport', `${Math.max(120, height)}px`);
      if (!screen) {
        dialog.style.maxHeight = `${Math.max(120, height - 24)}px`;
        dialog.style.top = `${(viewport?.offsetTop || 0) + 12}px`;
      }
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
  }, [externalChallenge, screen]);
  return createPortal(<>
    {externalChallenge && <div className="hs-challenge-backdrop" aria-hidden="true" />}
    <dialog ref={ref} className={`hs-dialog${screen ? ' hs-screen' : ''}${externalChallenge ? ' hs-external-challenge' : ''}`}
      aria-labelledby={titleId} data-editor={screen}
      onKeyDown={event => { if (externalChallenge && event.key === 'Escape' && !busy) onClose(); }}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      style={screen ? undefined : { position: 'fixed', margin: '0 auto', width: 'calc(100% - 24px)', maxWidth: 480, overflowY: 'auto', border: 0, borderRadius: 22, padding: 20 }}>
      {screen ? <>
        <header className="hs-screen-header"><AuthBack onClick={onClose} disabled={busy} />
          <h2 id={titleId} className="hs-title">{title}</h2>{header}</header>
      </> : <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-base font-semibold">{title}</h2>
        <button type="button" aria-label="Đóng" title="Đóng" disabled={busy} onClick={onClose} className="p-2"><X size={20} /></button>
      </div>}
      {children}
    </dialog></>, document.body);
}
