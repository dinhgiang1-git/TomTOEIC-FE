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
    <div className={cx('grid min-w-0 gap-1.5', className)}>
      <label
        htmlFor={inputId}
        className={srOnlyLabel ? 'sr-only' : 'font-semibold text-ink'}
      >
        {label}
      </label>
      {children}
      {hint && (
        <p id={hintId} className="m-0 text-ui text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p role="alert" className="m-0 text-ui text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
