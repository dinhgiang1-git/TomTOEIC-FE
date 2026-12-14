import { useId, type ReactNode } from 'react';

export function countWritingWords(value: string): number {
  return (value.match(/[\p{L}\p{N}]+(?:[’'‐-][\p{L}\p{N}]+)*/gu) ?? []).length;
}

export function writingWordRangeStatus(
  words: number,
  minWords?: number | null,
  maxWords?: number | null,
): 'UNDER' | 'IN_RANGE' | 'OVER' | null {
  const hasMin = typeof minWords === 'number' && minWords > 0;
  const hasMax = typeof maxWords === 'number' && maxWords > 0;
  if (!hasMin && !hasMax) return null;
  if (hasMin && words < minWords) return 'UNDER';
  if (hasMax && words > maxWords) return 'OVER';
  return 'IN_RANGE';
}

export function WritingEditor({ value, onChange, disabled, maxLength, en, status, suggestedWords, minWords, maxWords }: {
  value: string; onChange: (value: string) => void; disabled?: boolean; maxLength: number;
  en: boolean; status: ReactNode; suggestedWords?: number | null; minWords?: number | null; maxWords?: number | null;
}) {
  const id = useId();
  const words = countWritingWords(value);
  const rangeStatus = writingWordRangeStatus(words, minWords, maxWords);
  const rangeLabel = rangeStatus === 'UNDER'
    ? (en ? 'Below minimum' : 'dưới mức tối thiểu')
    : rangeStatus === 'OVER'
      ? (en ? 'Above maximum' : 'vượt mức tối đa')
      : rangeStatus === 'IN_RANGE'
        ? (en ? 'On target' : 'đạt chuẩn')
        : null;
  const rangeTone = rangeStatus === 'IN_RANGE'
    ? 'border-success/50 bg-success/15 text-success'
    : rangeStatus === 'OVER'
      ? 'border-danger/50 bg-danger/15 text-danger'
      : 'border-warning/70 bg-warning/20 text-ink';
  const targetRange = typeof minWords === 'number' && typeof maxWords === 'number' && maxWords > 0
    ? `${minWords}–${maxWords}`
    : null;

  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label htmlFor={id} className="text-ui font-semibold">{en ? 'Your response' : 'Bài viết của bạn'}</label>
      <div id={id + '-count'} className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
        <span className="tabular-nums">
          {words} {en ? 'words' : 'từ'}
          {targetRange ? ` / ${targetRange}` : suggestedWords ? ` · ${en ? 'Suggested' : 'Gợi ý'}: ${suggestedWords}` : ''}
        </span>
        {rangeLabel && (
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-caption font-semibold ${rangeTone}`}>
            {rangeLabel}
          </span>
        )}
      </div>
    </div>
    <textarea data-learning-input id={id} lang="en" value={value} onChange={event => onChange(event.target.value)} disabled={disabled} maxLength={maxLength}
      aria-describedby={id + '-count ' + id + '-status'} spellCheck
      className="h-[24rem] w-full resize-y rounded-control border border-edge bg-surface px-4 py-4 font-reading text-learning leading-relaxed text-ink outline-link placeholder:text-ink-muted/70 disabled:cursor-default sm:px-5"
      placeholder={en ? 'Write your response in English…' : 'Viết câu trả lời bằng tiếng Anh…'} />
    <div className="flex h-16 items-start justify-between gap-4 overflow-y-auto text-caption text-ink-muted sm:h-10">
      <span id={id + '-status'} role="status" aria-live="polite">{status}</span>
      <span className="shrink-0 tabular-nums">{value.length.toLocaleString(en ? 'en-GB' : 'vi-VN')} / {maxLength.toLocaleString(en ? 'en-GB' : 'vi-VN')}</span>
    </div>
  </div>;
}
