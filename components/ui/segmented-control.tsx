'use client';
import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactElement,
} from 'react';
import { cx } from '../../lib/ui-variants';
import { enabledSegmentIndex, segmentBox, type SegmentBox } from '../../lib/control-geometry';
export const segmentButtonClass = 'ui-segment-button';
export type SegmentedControlSize = 'sm' | 'md';
export type SegmentedControlLayout = 'equal' | 'auto';
export function SegmentedControl({
  activeIndex,
  count,
  size = 'sm',
  layout = 'equal',
  className,
  style,
  children,
  onKeyDown,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  activeIndex: number;
  count: number;
  size?: SegmentedControlSize;
  layout?: SegmentedControlLayout;
}) {
  const host = useRef<HTMLDivElement>(null),
    [marker, setMarker] = useState<SegmentBox | null>(null);
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<
    ButtonHTMLAttributes<HTMLButtonElement>
  >[];
  const valid =
    Number.isInteger(activeIndex) &&
    Number.isInteger(count) &&
    count > 0 &&
    activeIndex >= 0 &&
    activeIndex < Math.min(count, items.length) &&
    !items[activeIndex].props.disabled;
  useEffect(() => {
    const root = host.current;
    if (!root) return;
    let alive = true;
    const measure = () => {
      if (!alive) return;
      const button = valid
        ? root.querySelectorAll<HTMLButtonElement>(':scope > button')[activeIndex]
        : undefined;
      if (!button) {
        setMarker(null);
        return;
      }
      const parent = root.getBoundingClientRect();
      const box = segmentBox(
        {
          left: parent.left,
          top: parent.top,
          clientLeft: root.clientLeft,
          clientTop: root.clientTop,
          scrollLeft: root.scrollLeft,
          scrollTop: root.scrollTop,
        },
        button.getBoundingClientRect()
      );
      setMarker(old =>
        old?.x === box?.x &&
        old?.y === box?.y &&
        old?.width === box?.width &&
        old?.height === box?.height
          ? old
          : box
      );
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(root);
    root.querySelectorAll(':scope > button').forEach(button => observer?.observe(button));
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(() => {
      if (alive) measure();
    });
    return () => {
      alive = false;
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeIndex, count, valid, layout, children]);
  return (
    <div
      {...props}
      ref={host}
      data-size={size}
      data-layout={layout}
      data-measured={(valid && !!marker) || undefined}
      className={cx('ui-segmented', className)}
      style={{
        ...style,
        ...(layout === 'equal'
          ? { gridTemplateColumns: `repeat(${Math.max(1, items.length)},minmax(0,1fr))` }
          : {}),
      }}
      onKeyDown={event => {
        onKeyDown?.(event);
        if (
          event.defaultPrevented ||
          !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
        )
          return;
        const buttons = Array.from(
          host.current?.querySelectorAll<HTMLButtonElement>(':scope > button') ?? []
        );
        const current = buttons.indexOf(event.target as HTMLButtonElement);
        if (current < 0) return;
        const next = enabledSegmentIndex(
          buttons.map(b => b.disabled),
          current,
          event.key
        );
        if (next < 0) return;
        event.preventDefault();
        buttons[next].focus();
        buttons[next].click();
      }}
    >
      {valid && marker && (
        <span
          className="ui-segment-marker"
          aria-hidden="true"
          style={{
            transform: `translate(${marker.x}px,${marker.y}px)`,
            width: marker.width,
            height: marker.height,
          }}
        />
      )}
      {items.map((child, index) => {
        const selected = valid && index === activeIndex;
        const tab = child.props.role === 'tab';
        return cloneElement(child, {
          className: cx(segmentButtonClass, child.props.className),
          'aria-selected': tab ? selected : child.props['aria-selected'],
          'aria-pressed': !tab ? selected : child.props['aria-pressed'],
          ...(tab
            ? {
                tabIndex:
                  selected || (!valid && index === items.findIndex(c => !c.props.disabled))
                    ? 0
                    : -1,
              }
            : {}),
          'data-active': selected || undefined,
        } as ButtonHTMLAttributes<HTMLButtonElement>);
      })}
    </div>
  );
}
