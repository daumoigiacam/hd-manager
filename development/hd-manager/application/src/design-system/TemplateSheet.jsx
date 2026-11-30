import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useAppScreenBack } from '../hooks/useAppScreenBack.js';

export default function TemplateSheet({ title, eyebrow, onClose, closeDisabled = false, children }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useAppScreenBack(() => {
    if (!closeDisabled) onClose();
    return true;
  });
  return createPortal(
    <dialog ref={dialog} className="hd-template-sheet" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!closeDisabled) onClose(); }}>
      <header>
        <div>
          {eyebrow && <p className="hd-template-sheet__eyebrow">{eyebrow}</p>}
          <h2 id={titleId}>{title}</h2>
        </div>
        <button type="button" aria-label="Đóng bảng" disabled={closeDisabled} onClick={onClose}><X size={20} /></button>
      </header>
      {children}
    </dialog>, document.body
  );
}
