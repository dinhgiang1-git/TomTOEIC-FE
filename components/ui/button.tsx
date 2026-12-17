import type { ButtonHTMLAttributes, Ref } from 'react';
import {
  buttonBaseClass,
  buttonSizes,
  buttonVariants,
  cx,
  type ButtonSize,
  type ButtonVariant,
} from '../../lib/ui-variants';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pressed?: boolean;
  busy?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({
  variant = 'secondary',
  size = 'md',
  pressed,
  busy,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      aria-busy={busy || undefined}
      className={cx(buttonBaseClass, buttonVariants[variant], buttonSizes[size], className)}
      {...rest}
    >
      {children}
    </button>
  );
}
