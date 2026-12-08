import type { ReactNode } from 'react';
import { cx } from '../../lib/ui-variants';

export type StudyShellTone = 'default' | 'revealed' | 'correct' | 'incorrect';

export type StudyShellProps = {
  revealed?: boolean;
  tone?: StudyShellTone;
  progress?: number;
  label: string;
  toolbar?: ReactNode;
  audio?: ReactNode;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
};

const shellTones: Record<StudyShellTone, string> = {
  default: 'bg-[color-mix(in_srgb,var(--app-surface-muted)_75%,var(--app-surface))]',
  revealed: 'bg-[color-mix(in_srgb,hsl(var(--accent))_30%,var(--app-surface))]',
  correct: 'bg-[var(--app-quiz-right-surface)]',
  incorrect: 'bg-[var(--app-quiz-wrong-surface)]',
};

export function StudyShell({
  revealed = false,
  tone,
  progress,
  label,
  toolbar,
  audio,
  footer,
  className,
  children,
}: StudyShellProps) {
  const resolvedTone: StudyShellTone = tone ?? (revealed ? 'revealed' : 'default');
  return (
    <>
      {toolbar}
      <section
        aria-label={label}
        data-revealed={revealed ? 'true' : undefined}
        data-tone={resolvedTone !== 'default' ? resolvedTone : undefined}
        className={cx(
          'relative mt-[0.7rem] flex min-h-[34.5rem] flex-col overflow-hidden rounded-2xl border border-edge text-center shadow-card transition-[background-color] duration-240 ease-[var(--nh-motion-ease)] motion-reduce:transition-none @[35rem]:min-h-[27.5rem]',
          shellTones[resolvedTone],
          className,
        )}
      >
        {audio}
        {children}
        {footer}
        {typeof progress === 'number' && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-line/25">
            <div
              className="h-full bg-action transition-[width] duration-240 ease-[var(--nh-motion-ease)] motion-reduce:transition-none"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        )}
      </section>
    </>
  );
}
