import {
  fallbackHighlights,
  validHighlightSpans,
  type HighlightSpan,
  type GrammarRole,
} from '../lib/grammar-studio';
export function PatternExampleHighlight({
  text,
  formula,
  spans,
  activeRole,
}: {
  text: string;
  formula: string;
  spans?: HighlightSpan[];
  activeRole?: GrammarRole;
}) {
  const ranges = validHighlightSpans(text, spans ?? fallbackHighlights(text, formula));
  let last = 0;
  const pieces = ranges.flatMap((s, i) => {
    const before = text.slice(last, s.start);
    last = s.end;
    return [
      before,
      <mark
        key={i}
        data-role={s.role ?? 'keyword'}
        data-emphasis={!activeRole || activeRole === s.role ? 'true' : 'false'}
        className="grammar-slot-mark"
      >
        {text.slice(s.start, s.end)}
      </mark>,
    ];
  });
  return (
    <>
      {pieces}
      {text.slice(last)}
    </>
  );
}
