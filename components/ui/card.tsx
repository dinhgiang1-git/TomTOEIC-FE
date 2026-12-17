import type { HTMLAttributes } from 'react';
import {
  cardElevations,
  cardPaddings,
  cardTones,
  cx,
  type CardElevation,
  type CardPadding,
  type CardTone,
} from '../../lib/ui-variants';

export type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article';
  tone?: CardTone;
  padding?: CardPadding;
  elevation?: CardElevation;
  interactive?: boolean;
};

export function Card({
  as: Tag = 'div',
  tone = 'surface',
  padding = 'md',
  elevation = 'default',
  interactive = false,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      className={cx(
        'sketch-surface rounded-card',
        cardElevations[elevation],
        cardTones[tone],
        cardPaddings[padding],
        interactive && 'press-effect',
        className
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
