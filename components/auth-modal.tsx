'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AuthForm } from './auth-form';
import { usePreferences } from './preferences-provider';
import { Dialog } from './ui/dialog';

const AuthModalContext = createContext<(() => void) | null>(null);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  return (
    <AuthModalContext.Provider value={show}>
      {children}
      <Dialog
        open={open}
        onClose={close}
        size="compact"
        tone="paper"
        closeLabel={t.closeLogin}
        ariaLabelledBy="auth-modal-title"
        ariaDescribedBy="auth-modal-description"
        className="px-[1.4rem] pt-[1.35rem] pb-5 text-ui leading-[1.45] max-[480px]:border-[3px] max-[480px]:px-4 max-[480px]:py-[1.2rem]"
      >
        <AuthForm onSuccess={close} />
      </Dialog>
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const show = useContext(AuthModalContext);
  if (!show) throw new Error('AuthModalProvider is missing');
  return show;
}
