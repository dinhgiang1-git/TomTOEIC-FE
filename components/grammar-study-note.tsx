'use client';

import { Bookmark, ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';

export function GrammarStudyNote({
  usage,
  tip,
  en,
  onOpen,
}: {
  usage?: string;
  tip?: string;
  en: boolean;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="grammar-study-note" data-open={open}>
      <button
        type="button"
        id={`${id}-trigger`}
        className="grammar-study-note-trigger"
        aria-expanded={open}
        aria-controls={`${id}-body`}
        onClick={() => {
          if (!open) onOpen?.();
          setOpen(value => !value);
        }}
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-warning/30 text-[var(--warning-text)]">
          <Bookmark size={13} aria-hidden="true" />
        </span>
        <span className="flex-1 text-start text-sm font-bold">
          <span className="grammar-note-heading">
            {en ? 'Usage notes & tips' : 'Ghi chú cách dùng'}
          </span>
        </span>
        <span className="hidden text-xs font-medium text-ink-muted sm:inline">
          {open ? (en ? 'Hide' : 'Thu gọn') : en ? 'Expand' : 'Xem chi tiết'}
        </span>
        <ChevronDown size={16} className="grammar-study-note-chevron shrink-0" aria-hidden="true" />
      </button>
      <div
        id={`${id}-body`}
        className="grammar-study-note-reveal"
        role="region"
        aria-labelledby={`${id}-trigger`}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="grammar-study-note-paper">
            {usage && (
              <p className="m-0 whitespace-pre-line text-ui leading-relaxed text-ink/90">{usage}</p>
            )}
            {tip && (
              <p className="m-0 whitespace-pre-line rounded-control border border-warning/40 bg-surface/85 px-3.5 py-2.5 text-ui leading-relaxed text-ink/90">
                <strong className="grammar-note-mark font-bold text-ink">
                  {en ? 'Remember: ' : 'Mẹo nhớ: '}
                </strong>
                {tip}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
