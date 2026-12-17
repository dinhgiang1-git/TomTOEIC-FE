import type { LucideIcon } from 'lucide-react';
import { cx } from '../../lib/ui-variants';
import { Button } from '../ui/button';

export type StudyModeItem<T extends string> = {
  id: T;
  label: string;
  icon?: LucideIcon;
  disabled?: boolean;
};

export function StudyModeSwitcher<T extends string>({
  title,
  ariaLabel,
  modes,
  activeMode,
  onSelect,
  variant = 'grid',
  className,
}: {
  title?: string;
  ariaLabel: string;
  modes: StudyModeItem<T>[];
  activeMode: T;
  onSelect: (mode: T) => void;
  variant?: 'grid' | 'inline';
  className?: string;
}) {
  if (variant === 'inline') {
    return (
      <div
        className={cx('flex flex-wrap items-center gap-[0.65rem]', className)}
        role="group"
        aria-label={ariaLabel}
      >
        {modes.map(({ id, label, disabled }) => (
          <Button
            key={id}
            variant="secondary"
            size="md"
            pressed={activeMode === id}
            disabled={disabled}
            onClick={() => onSelect(id)}
            className={activeMode !== id ? 'study-mode-muted' : undefined}
          >
            {label}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <section className={cx('my-3.5', className)} aria-label={ariaLabel}>
      {title && <h2 className="m-0 mb-2.5 text-[1rem] font-bold">{title}</h2>}
      <div
        className={cx(
          'grid grid-cols-2 gap-2',
          modes.length === 5
            ? '@[42rem]:grid-cols-3 @[64rem]:grid-cols-5'
            : '@[42rem]:grid-cols-3 @[64rem]:grid-cols-6'
        )}
      >
        {modes.map(({ id, label, icon: Icon, disabled }) => (
          <Button
            key={id}
            variant="secondary"
            size="md"
            pressed={activeMode === id}
            disabled={disabled}
            onClick={() => onSelect(id)}
            className={cx('justify-start', activeMode !== id && 'study-mode-muted')}
          >
            {Icon && <Icon size={16} aria-hidden="true" />}
            <span>{label}</span>
          </Button>
        ))}
      </div>
    </section>
  );
}
