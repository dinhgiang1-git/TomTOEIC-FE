import type { HTMLAttributes } from 'react';
import { cx } from '../../lib/ui-variants';

export const segmentButtonClass =
  'relative z-[1] inline-flex min-w-0 items-center justify-center gap-1.5 border-0 bg-transparent font-inherit font-semibold leading-[1.3] transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-[var(--app-focus)] disabled:cursor-default disabled:text-ink-muted disabled:opacity-55 motion-reduce:transition-none';

export function SegmentedControl({ activeIndex, count, className, style, children, ...props }: HTMLAttributes<HTMLDivElement> & {
  activeIndex: number;
  count: number;
}) {
  return (
    <div
      {...props}
      className={cx('sketch-surface relative isolate inline-grid overflow-hidden rounded-control border-2 border-edge bg-surface shadow-card', className)}
      style={{ ...style, gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-action transition-[clip-path] duration-320 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{ clipPath: `inset(0 ${100 - ((activeIndex + 1) * 100) / count}% 0 ${(activeIndex * 100) / count}%)` }}
      />
      {children}
    </div>
  );
}
