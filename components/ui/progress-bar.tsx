import { cx } from '../../lib/ui-variants';

export type ProgressBarProps = {
  value: number;
  max: number;
  'aria-label': string;
  className?: string;
};

export function ProgressBar({ value, max, className, ...rest }: ProgressBarProps) {
  return (
    <progress
      value={value}
      max={max}
      aria-label={rest['aria-label']}
      className={cx(
        'app-progress block h-[0.55rem] w-full overflow-hidden rounded-control border border-edge',
        className,
      )}
    />
  );
}
