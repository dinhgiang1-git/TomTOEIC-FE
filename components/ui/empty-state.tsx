import type { ReactNode } from 'react';
import { cx } from '../../lib/ui-variants';
import { Card } from './card';

export type EmptyStateProps = {
  as?: 'section' | 'div';
  title: ReactNode;
  headingLevel?: 1 | 2;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
};

export function EmptyState({
  as = 'section',
  title,
  headingLevel = 2,
  description,
  action,
  className,
  children,
}: EmptyStateProps) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2';
  return (
    <Card
      as={as}
      tone="surface"
      padding="lg"
      className={cx('max-w-[43rem] border-2', className)}
    >
      <Heading
        className={
          headingLevel === 1
            ? 'm-0 mb-1.5 font-heading text-[clamp(1.75rem,3vw,2rem)] font-bold leading-[1.2] tracking-[-0.025em]'
            : 'm-0 font-heading text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]'
        }
      >
        {title}
      </Heading>
      {description && <p className="mt-2 mb-3.5 text-ink-muted">{description}</p>}
      {children}
      {action}
    </Card>
  );
}
