'use client';

import type { HighlightSpan } from '../lib/grammar-studio';
import type { GrammarExample } from '../lib/grammar-learning';
import { SpeakButton } from './speak-button';
import { PatternExampleHighlight } from './pattern-example-highlight';

export function GrammarExamplePanel({
  example,
  formula,
  onPlay,
  spans,
}: {
  example: GrammarExample;
  formula: string;
  onPlay?: () => void;
  en: boolean;
  spans?: HighlightSpan[];
}) {
  return (
    <div className="grid gap-3">
      <div className="flex items-start justify-between gap-3">
        <p
          key={example.english}
          className="study-question-enter m-0 text-prompt font-semibold leading-snug text-ink"
          lang="en"
        >
          <PatternExampleHighlight text={example.english} formula={formula} spans={spans} />
        </p>
        <SpeakButton
          text={example.english}
          audio={example.audio}
          kind="EXAMPLE"
          iconOnly
          size="sm"
          onPlay={onPlay}
        />
      </div>
      <p
        className="m-0 border-t border-edge/10 pt-2.5 text-learning leading-relaxed text-ink-muted"
        lang="vi"
      >
        {example.vietnamese}
      </p>
    </div>
  );
}
