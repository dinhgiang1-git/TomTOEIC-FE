'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  cx,
  dialogSizes,
  dialogTones,
  type DialogSize,
  type DialogTone,
} from '../../lib/ui-variants';

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  size?: DialogSize;
  tone?: DialogTone;
  closeLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  className?: string;
  children: ReactNode;
};

export function Dialog({
  open,
  onClose,
  size = 'compact',
  tone = 'surface',
  closeLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  className,
  children,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (!open) {
      if (el.open) el.close();
      return;
    }
    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!el.open) el.showModal();
    el.scrollTop = 0;
    return () => {
      document.body.style.overflow = previousOverflow;
      const opener = openerRef.current;
      openerRef.current = null;
      if (opener && opener.isConnected) {
        queueMicrotask(() => opener.focus({ preventScroll: true }));
      }
    };
  }, [open]);

  const closeButtonTone =
    tone === 'paper'
      ? 'text-[#536e82] hover:bg-[#ece9dc] hover:text-[#19354a]'
      : 'text-ink-muted hover:bg-surface-muted hover:text-ink';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) {
          onClose();
        }
      }}
      className={cx(
        'fixed inset-0 m-auto max-w-none max-h-[var(--modal-max-height)] overflow-y-auto overscroll-contain font-ui',
        dialogSizes[size],
        dialogTones[tone],
        className
      )}
    >
      {open && (
        <>
          {closeLabel && (
            <button
              type="button"
              aria-label={closeLabel}
              onClick={onClose}
              className={cx(
                'press-effect absolute top-2.5 right-2.5 ui-dialog-close grid place-items-center rounded border-0 bg-transparent p-0',
                closeButtonTone
              )}
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
          {children}
        </>
      )}
    </dialog>
  );
}
