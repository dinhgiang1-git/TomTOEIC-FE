'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useStableHeight } from '../study/use-stable-height';

// Scope this boundary by account and workspace. Pending updates retain only
// the last committed view, with interactions disabled until fresh data arrives.
export function StableContent({
  pending = false,
  children,
  label = 'Đang cập nhật nội dung…',
  className,
  contentClassName = 'flow-root min-w-0',
  reserve = 'workspace',
  fill = false,
}: {
  pending?: boolean;
  children: ReactNode;
  label?: string;
  className?: string;
  contentClassName?: string;
  reserve?: 'workspace' | 'pending';
  fill?: boolean;
}) {
  const committed = useRef<ReactNode>(null);
  const size = useStableHeight(!pending, fill);
  useLayoutEffect(() => {
    if (!pending) committed.current = children;
  }, [pending, children]);
  const retained = pending && committed.current !== null;
  return (
    <div
      className={className}
      style={{
        minHeight: pending || reserve === 'workspace' ? size.minHeight : undefined,
        overflowAnchor: 'none',
      }}
      aria-busy={pending || undefined}
    >
      {retained && (
        <span role="status" className="sr-only">
          {label}
        </span>
      )}
      <div
        ref={size.ref}
        className={[contentClassName, fill && 'stable-content-fill'].filter(Boolean).join(' ')}
        inert={retained}
        aria-hidden={retained || undefined}
      >
        {retained ? committed.current : children}
      </div>
    </div>
  );
}
