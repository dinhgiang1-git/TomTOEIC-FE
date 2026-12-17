'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { cx } from '../../lib/ui-variants';

export type DropdownOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type DropdownSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  ariaLabel?: string;
  id?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  className?: string;
  triggerClassName?: string;
  placeholder?: string;
};

export function DropdownSelect({
  value,
  onChange,
  options,
  ariaLabel,
  id,
  disabled = false,
  size = 'md',
  align = 'left',
  className,
  triggerClassName,
  placeholder,
}: DropdownSelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [above, setAbove] = useState(false);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const list = listRef.current;
    const item = list?.children[activeIndex] as HTMLElement | undefined;
    if (!list || !item) return;
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
  }, [open, activeIndex]);

  const selectedIndex = options.findIndex(opt => opt.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function openMenu(initialIdx?: number) {
    if (disabled) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setAbove(below < Math.min(272, options.length * 44 + 28) && rect.top > below);
    }
    setOpen(true);
    const fallback = selectedIndex >= 0 ? selectedIndex : options.findIndex(o => !o.disabled);
    setActiveIndex(initialIdx !== undefined ? initialIdx : fallback);
  }

  function choose(option: DropdownOption) {
    if (option.disabled) return;
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function move(delta: number) {
    if (!options.length) return;
    let next = activeIndex;
    for (let step = 0; step < options.length; step++) {
      next = (next + delta + options.length) % options.length;
      if (!options[next].disabled) {
        setActiveIndex(next);
        return;
      }
    }
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === 'Tab') setOpen(false);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) openMenu();
      else move(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openMenu();
      else move(-1);
    } else if (event.key === 'Home' && open) {
      event.preventDefault();
      const first = options.findIndex(o => !o.disabled);
      if (first >= 0) setActiveIndex(first);
    } else if (event.key === 'End' && open) {
      event.preventDefault();
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if ((event.key === 'Enter' || event.key === ' ') && open) {
      event.preventDefault();
      if (activeIndex >= 0 && options[activeIndex]) {
        choose(options[activeIndex]);
      } else {
        setOpen(false);
      }
    }
  }

  return (
    <div ref={rootRef} className={cx('relative min-w-0', className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        role="combobox"
        aria-activedescendant={open && activeIndex >= 0 ? listId + '-' + activeIndex : undefined}
        className={cx(
          'ui-dropdown-trigger flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-control border-2 bg-surface px-3 text-left font-medium text-ink transition-colors disabled:cursor-default disabled:opacity-55',
          size === 'sm' ? 'ctrl-field-sm' : 'ctrl-field-md',
          open
            ? 'border-edge shadow-[1.5px_1.5px_0_var(--nh-shadow-color)]'
            : 'border-edge/35 hover:border-edge/65',
          triggerClassName
        )}
      >
        <span className="truncate">{selected?.label ?? placeholder ?? ''}</span>
        <ChevronDown
          size={17}
          aria-hidden="true"
          className={cx(
            'shrink-0 text-ink-muted transition-transform duration-150',
            open && 'rotate-180 text-ink'
          )}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          onMouseDown={event => event.preventDefault()}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className={cx(
            'ui-dropdown-menu notebook-scroll absolute z-50 m-0 max-h-64 min-w-full list-none overflow-y-auto overscroll-contain rounded-card border-2 border-edge bg-surface p-1.5 shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_22%,transparent)]',
            above ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;
            return (
              <li key={option.value} role="none" className="m-0 p-0">
                <button
                  type="button"
                  role="option"
                  id={listId + '-' + index}
                  tabIndex={-1}
                  aria-selected={isSelected}
                  disabled={option.disabled}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => choose(option)}
                  className={cx(
                    'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[8px] border-0 px-2.5 py-2 text-left text-ui transition-colors disabled:cursor-default disabled:opacity-45',
                    isSelected
                      ? 'bg-link/10 font-semibold text-link'
                      : isActive
                        ? 'bg-surface-muted font-medium text-ink'
                        : 'bg-transparent font-medium text-ink hover:bg-surface-muted'
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && (
                    <Check size={14} className="shrink-0 text-link" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
