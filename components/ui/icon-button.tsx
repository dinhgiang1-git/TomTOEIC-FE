import type { ButtonHTMLAttributes, Ref } from 'react';
import { buttonBaseClass, buttonVariants, cx, type ButtonVariant } from '../../lib/ui-variants';

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  'aria-label': string;
  variant?: ButtonVariant;
  size?: 'xs' | 'sm' | 'md';
  ref?: Ref<HTMLButtonElement>;
};

const iconSizes = {
  xs: 'ui-icon-button ctrl-size-xs',
  sm: 'ui-icon-button ctrl-size-sm',
  md: 'ui-icon-button ctrl-size-md',
} as const;

export function IconButton({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className,
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={cx(buttonBaseClass, buttonVariants[variant], iconSizes[size], className)}
      {...rest}
    >
      {children}
    </button>
  );
}
