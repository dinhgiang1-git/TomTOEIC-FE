import type { ReactNode } from 'react';
import { cx } from '../../lib/ui-variants';

export type FieldProps = {
  label: ReactNode;
  inputId?: string;
  srOnlyLabel?: boolean;
  hint?: ReactNode;
  hintId?: string;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function Field({
  label,
  inputId,
  srOnlyLabel = false,
  hint,
  hintId,
  error,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cx('grid min-w-0 gap-1', className)}>
      <label
        htmlFor={inputId}
        className={
          srOnlyLabel ? 'sr-only' : 'text-[0.84375rem] leading-[1.35] font-semibold text-ink'
        }
      >
        {label}
      </label>
      {children}
      {hint && (
        <p id={hintId} className="m-0 text-[0.78125rem] leading-[1.5] text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p role="alert" className="m-0 text-[0.78125rem] leading-[1.5] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
