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
}: {
  title?: string;
  ariaLabel: string;
  modes: StudyModeItem<T>[];
  activeMode: T;
  onSelect: (mode: T) => void;
  variant?: 'grid' | 'inline';
}) {
  if (variant === 'inline') {
    return (
      <div className="flex flex-wrap items-center gap-[0.65rem]" role="group" aria-label={ariaLabel}>
        {modes.map(({ id, label, disabled }) => (
          <Button
            key={id}
            variant="secondary"
            size="md"
            pressed={activeMode === id}
            disabled={disabled}
            onClick={() => onSelect(id)}
          >
            {label}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <section className="my-6" aria-label={ariaLabel}>
      {title && <h2 className="m-0 mb-2.5 text-[1.15rem] font-bold">{title}</h2>}
      <div
        className={cx(
          'grid grid-cols-2 gap-[0.65rem]',
          '@[42rem]:grid-cols-3 @[64rem]:grid-cols-6',
        )}
      >
        {modes.map(({ id, label, icon: Icon, disabled }) => (
          <Button
            key={id}
            variant="secondary"
            size="sm"
            pressed={activeMode === id}
            disabled={disabled}
            onClick={() => onSelect(id)}
            className="justify-start p-[0.85rem]"
          >
            {Icon && <Icon size={20} aria-hidden="true" />}
            <span>{label}</span>
          </Button>
        ))}
      </div>
    </section>
  );
}
