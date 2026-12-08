import type { HTMLAttributes } from 'react';
import { cardPaddings, cardTones, cx, type CardPadding, type CardTone } from '../../lib/ui-variants';

export type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article';
  tone?: CardTone;
  padding?: CardPadding;
  interactive?: boolean;
};

export function Card({
  as: Tag = 'div',
  tone = 'surface',
  padding = 'md',
  interactive = false,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cx(
        'sketch-surface rounded-card border-2 shadow-card',
        cardTones[tone],
        cardPaddings[padding],
        interactive && 'press-effect',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
