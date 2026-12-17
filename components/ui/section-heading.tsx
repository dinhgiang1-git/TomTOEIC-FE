import type { ReactNode } from 'react';
import { cx } from '../../lib/ui-variants';

export type SectionHeadingProps = {
  level?: 1 | 2 | 3;
  id?: string;
  lined?: boolean;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function SectionHeading({
  level = 2,
  id,
  lined = false,
  action,
  className,
  children,
}: SectionHeadingProps) {
  const Tag = `h${level}` as const;

  if (lined) {
    return (
      <div className={cx('flex items-center gap-3.5', className)}>
        <Tag
          id={id}
          className="m-0 scroll-mt-[calc(var(--topbar-height)+0.75rem)] font-heading text-section leading-[1.35]"
        >
          {children}
        </Tag>
        <span aria-hidden="true" className="flex-1 border-t border-edge/25" />
        {action}
      </div>
    );
  }

  return (
    <div
      className={cx(
        'mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2',
        className
      )}
    >
      <Tag id={id} className="m-0 font-heading text-section leading-[1.35]">
        {children}
      </Tag>
      {action}
    </div>
  );
}
