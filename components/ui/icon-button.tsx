import type { ButtonHTMLAttributes, Ref } from 'react';
import { buttonBaseClass, buttonVariants, cx, type ButtonVariant } from '../../lib/ui-variants';

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  'aria-label': string;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  ref?: Ref<HTMLButtonElement>;
};

const iconSizes = {
  sm: 'min-h-10 w-10 p-0',
  md: 'min-h-11 w-11 p-0',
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
