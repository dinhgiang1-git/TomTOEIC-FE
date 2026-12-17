'use client';

import { useEffect, useRef, useState } from 'react';
import { cx } from '../../lib/ui-variants';

export type ProgressBarProps = {
  value: number;
  max: number;
  'aria-label': string;
  className?: string;
};

export function ProgressBar({ value, max, className, ...rest }: ProgressBarProps) {
  const limit = Number.isFinite(max) && max > 0 ? max : 1;
  const current = Number.isFinite(value) ? Math.min(limit, Math.max(0, value)) : 0;
  const percent = (current / limit) * 100;
  const complete = current === limit;
  const previouslyComplete = useRef(complete);
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    const justCompleted = complete && !previouslyComplete.current;
    previouslyComplete.current = complete;
    setCelebrating(justCompleted);
    if (!justCompleted) return;
    const timer = window.setTimeout(() => setCelebrating(false), 1250);
    return () => window.clearTimeout(timer);
  }, [complete]);

  return (
    <div
      role="progressbar"
      data-empty={current === 0 || undefined}
      data-complete={complete || undefined}
      data-celebrating={celebrating || undefined}
      aria-valuenow={current}
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-label={rest['aria-label']}
      className={cx('app-progress', className)}
    >
      <span aria-hidden="true" className="app-progress-ink" style={{ width: percent + '%' }} />
    </div>
  );
}
