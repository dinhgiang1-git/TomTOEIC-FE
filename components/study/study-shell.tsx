import type { ReactNode } from 'react';
import { ProgressBar } from '../ui/progress-bar';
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
  default:
    'border-edge/22 bg-[color-mix(in_srgb,var(--app-surface-muted)_82%,var(--app-surface))] dark:border-edge/28 dark:bg-[color-mix(in_srgb,var(--app-surface-muted)_85%,var(--app-paper))]',
  revealed: 'border-link/35 bg-[color-mix(in_srgb,hsl(var(--accent))_30%,var(--app-surface))]',
  correct: 'border-[var(--app-answer-correct-edge)]/55 bg-[var(--app-quiz-right-surface)]',
  incorrect: 'border-[var(--app-answer-incorrect-edge)]/55 bg-[var(--app-quiz-wrong-surface)]',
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
        data-study-shell=""
        aria-label={label}
        data-revealed={revealed ? 'true' : undefined}
        data-tone={resolvedTone !== 'default' ? resolvedTone : undefined}
        className={cx(
          'relative mt-[0.7rem] flex min-h-[34.5rem] flex-col overflow-hidden rounded-xl border text-center transition-[background-color,border-color] duration-240 ease-[var(--nh-motion-ease)] motion-reduce:transition-none after:pointer-events-none after:absolute after:inset-0 after:z-[2] after:rounded-[inherit] after:shadow-[inset_2px_2px_0_color-mix(in_srgb,var(--app-edge)_10%,transparent)] dark:after:shadow-[inset_2px_2px_0_rgba(20,16,23,0.45)] @[35rem]:min-h-[28.5rem]',
          shellTones[resolvedTone],
          className
        )}
      >
        {audio}
        {children}
        {footer}
        {typeof progress === 'number' && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0">
            <ProgressBar
              value={progress}
              max={100}
              aria-label={label}
              className="app-progress-compact"
            />
          </div>
        )}
      </section>
    </>
  );
}
