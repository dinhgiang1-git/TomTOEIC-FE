import type { HTMLAttributes } from 'react';
import { cx } from '../../lib/ui-variants';

export type PageContainerVariant = 'page' | 'reading' | 'wide';

const containerVariants: Record<PageContainerVariant, string> = {
  page: 'mx-auto max-w-page px-[clamp(0rem,3vw-1.25rem,1.75rem)]',
  reading: 'mx-auto max-w-reading',
  wide: 'mx-auto max-w-[90rem]',
};

export type PageContainerProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section';
  variant?: PageContainerVariant;
};

export function PageContainer({
  as: Tag = 'div',
  variant = 'page',
  className,
  children,
  ...rest
}: PageContainerProps) {
  return (
    <Tag className={cx('w-full min-w-0', containerVariants[variant], className)} {...rest}>
      {children}
    </Tag>
  );
}
