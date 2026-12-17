import Link from 'next/link';
import type { ComponentProps } from 'react';
import {
  buttonBaseClass,
  buttonSizes,
  buttonVariants,
  cx,
  type ButtonSize,
  type ButtonVariant,
} from '../../lib/ui-variants';

export type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link
      className={cx(buttonBaseClass, buttonVariants[variant], buttonSizes[size], className)}
      {...rest}
    >
      {children}
    </Link>
  );
}
