import type { InputHTMLAttributes, SelectHTMLAttributes, Ref } from 'react';
import { cx } from '../../lib/ui-variants';
export type InputSize = 'sm' | 'md';
export const inputControlClass = (size: InputSize = 'md') => `ui-input ctrl-field-${size}`;
export function Input({
  size = 'md',
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  size?: InputSize;
  ref?: Ref<HTMLInputElement>;
}) {
  return <input className={cx(inputControlClass(size), className)} {...props} />;
}
export function Select({
  size = 'md',
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & {
  size?: InputSize;
  ref?: Ref<HTMLSelectElement>;
}) {
  return <select className={cx(inputControlClass(size), className)} {...props} />;
}
