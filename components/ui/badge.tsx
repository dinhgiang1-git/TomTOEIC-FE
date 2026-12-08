import type { HTMLAttributes } from 'react';
import { badgeSizes, badgeTones, cx, type BadgeSize, type BadgeTone } from '../../lib/ui-variants';

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
  size?: BadgeSize;
};

export function Badge({
  tone = 'neutral',
  size = 'sm',
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-[0.3rem] border font-semibold',
        badgeTones[tone],
        badgeSizes[size],
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}
