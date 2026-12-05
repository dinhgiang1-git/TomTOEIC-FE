'use client';

import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AuthForm } from './auth-form';
import { usePreferences } from './preferences-provider';

const AuthModalContext = createContext<(() => void) | null>(null);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) { dialog.current?.close(); return; }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!dialog.current?.open) dialog.current?.showModal();
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  return <AuthModalContext.Provider value={show}>
    {children}
    <dialog ref={dialog} className="auth-modal" aria-labelledby="auth-modal-title" aria-describedby="auth-modal-description"
      onCancel={close} onClose={close} onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
      }}>
      {open && <>
        <button className="auth-close auth-press" type="button" aria-label={t.closeLogin} onClick={close}><X size={23} aria-hidden="true" /></button>
        <AuthForm onSuccess={close} />
      </>}
    </dialog>
  </AuthModalContext.Provider>;
}

export function useAuthModal() {
  const show = useContext(AuthModalContext);
  if (!show) throw new Error('AuthModalProvider is missing');
  return show;
}
