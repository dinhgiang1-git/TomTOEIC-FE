'use client';

import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';

export function GrammarStudyNote({ usage, tip, en, onOpen }: { usage?: string; tip?: string; en: boolean; onOpen?:()=>void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="grammar-study-note" data-open={open}>
      <button type="button" id={`${id}-trigger`} className="grammar-study-note-trigger" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => {if(!open)onOpen?.();setOpen(value => !value);}}>
        <span className="flex-1 text-start text-sm font-semibold"><span className="grammar-note-heading">{en ? 'Usage notes' : 'Ghi chú cách dùng'}</span></span>
        <ChevronDown size={16} className="grammar-study-note-chevron shrink-0" aria-hidden="true" />
      </button>
      <div id={`${id}-body`} className="grammar-study-note-reveal" role="region" aria-labelledby={`${id}-trigger`} aria-hidden={!open} inert={!open}>
        <div className="min-h-0 overflow-hidden">
          <div className="grammar-study-note-paper">
            {usage && <p className="m-0 whitespace-pre-line text-learning text-ink-muted">{usage}</p>}
            {tip && <p className="m-0 whitespace-pre-line text-learning text-ink-muted"><strong className="grammar-note-mark font-semibold text-ink">{en ? 'Remember: ' : 'Lưu ý: '}</strong>{tip}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
