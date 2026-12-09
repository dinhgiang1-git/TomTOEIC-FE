import { useId, type ReactNode } from 'react';

export function countWritingWords(value: string): number {
  return (value.match(/[\p{L}\p{N}]+(?:[’'‐-][\p{L}\p{N}]+)*/gu) ?? []).length;
}

export function WritingEditor({ value, onChange, disabled, maxLength, en, status, suggestedWords }: {
  value: string; onChange: (value: string) => void; disabled?: boolean; maxLength: number;
  en: boolean; status: ReactNode; suggestedWords?: number | null;
}) {
  const id = useId(); const words = countWritingWords(value);
  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <label htmlFor={id} className="text-ui font-semibold">{en ? 'Your response' : 'Bài viết của bạn'}</label>
      <span id={id + '-count'} className="text-caption text-ink-muted">{words} {en ? 'words' : 'từ'}{suggestedWords ? ` · ${en ? 'Suggested' : 'Gợi ý'}: ${suggestedWords}` : ''}</span>
    </div>
    <textarea id={id} lang="en" value={value} onChange={event => onChange(event.target.value)} disabled={disabled} maxLength={maxLength}
      aria-describedby={id + '-count ' + id + '-status'} spellCheck
      className="h-[24rem] w-full resize-y rounded-control border border-edge bg-surface px-4 py-4 font-reading text-learning leading-relaxed text-ink outline-link placeholder:text-ink-muted/70 disabled:cursor-default sm:px-5"
      placeholder={en ? 'Write your response in English…' : 'Viết câu trả lời bằng tiếng Anh…'} />
    <div className="flex h-16 items-start justify-between gap-4 overflow-y-auto text-caption text-ink-muted sm:h-10">
      <span id={id + '-status'} role="status" aria-live="polite">{status}</span>
      <span className="shrink-0 tabular-nums">{value.length.toLocaleString(en ? 'en-GB' : 'vi-VN')} / {maxLength.toLocaleString(en ? 'en-GB' : 'vi-VN')}</span>
    </div>
  </div>;
}
