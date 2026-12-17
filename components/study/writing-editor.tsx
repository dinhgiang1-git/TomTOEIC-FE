import { useId, type ReactNode, type RefObject } from 'react';

export function countWritingWords(value: string): number {
  return (value.match(/[\p{L}\p{N}]+(?:[’'‐-][\p{L}\p{N}]+)*/gu) ?? []).length;
}

export function writingWordRangeStatus(
  words: number,
  minWords?: number | null,
  maxWords?: number | null
): 'UNDER' | 'IN_RANGE' | 'OVER' | null {
  const hasMin = typeof minWords === 'number' && minWords > 0;
  const hasMax = typeof maxWords === 'number' && maxWords > 0;
  if (!hasMin && !hasMax) return null;
  if (hasMin && words < minWords) return 'UNDER';
  if (hasMax && words > maxWords) return 'OVER';
  return 'IN_RANGE';
}

function countParagraphs(value: string): number {
  return value
    .split(/\n\s*\n/)
    .map(part => part.trim())
    .filter(Boolean).length;
}

function countSentences(value: string): number {
  return value
    .split(/[.!?]+(?:\s|$)/)
    .map(part => part.trim())
    .filter(part => /[\p{L}\p{N}]/u.test(part)).length;
}

export function WritingEditor({
  value,
  onChange,
  disabled,
  maxLength,
  en,
  status,
  suggestedWords,
  minWords,
  maxWords,
  textareaRef,
  footerActions,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  maxLength: number;
  en: boolean;
  status: ReactNode;
  suggestedWords?: number | null;
  minWords?: number | null;
  maxWords?: number | null;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  footerActions?: ReactNode;
}) {
  const id = useId();
  const words = countWritingWords(value);
  const paragraphs = countParagraphs(value);
  const sentences = countSentences(value);
  const rangeStatus = writingWordRangeStatus(words, minWords, maxWords);

  const rangeLabel =
    rangeStatus === 'UNDER'
      ? en
        ? `${Math.max(0, (minWords ?? 0) - words)} more to target`
        : `Còn thiếu ${Math.max(0, (minWords ?? 0) - words)} từ`
      : rangeStatus === 'OVER'
        ? en
          ? `${words - (maxWords ?? 0)} words over`
          : `Vượt ${words - (maxWords ?? 0)} từ`
        : rangeStatus === 'IN_RANGE'
          ? en
            ? 'On target'
            : 'Đạt chuẩn độ dài'
          : null;

  const rangeTone =
    rangeStatus === 'IN_RANGE'
      ? 'border-[var(--app-answer-correct-edge)]/45 bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]'
      : rangeStatus === 'OVER'
        ? 'border-danger/45 bg-danger/12 text-danger'
        : 'border-[hsl(var(--warning-border))] bg-[hsl(var(--warning-bg))] text-[hsl(var(--warning-text))]';

  const barTone =
    rangeStatus === 'IN_RANGE' ? 'bg-success' : rangeStatus === 'OVER' ? 'bg-danger' : 'bg-action';

  const targetRange =
    typeof minWords === 'number' && typeof maxWords === 'number' && maxWords > 0
      ? `${minWords}–${maxWords}`
      : null;

  const progressGoal =
    typeof minWords === 'number' && minWords > 0
      ? minWords
      : typeof suggestedWords === 'number' && suggestedWords > 0
        ? suggestedWords
        : 0;
  const progressPct =
    progressGoal > 0 ? Math.min(100, Math.round((words / progressGoal) * 100)) : 0;

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-[16px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)]">
      {/* Live Telemetry Header */}
      <div className="grid gap-2.5 border-b border-line bg-surface-muted/45 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor={id} className="text-sm font-bold text-ink">
              {en ? 'Your essay sheet' : 'Trang viết của bạn'}
            </label>
            <div className="flex items-center gap-2 text-xs tabular-nums text-ink-muted">
              <span>
                <strong className="font-semibold text-ink">{paragraphs}</strong>{' '}
                {en ? 'para' : 'đoạn'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-semibold text-ink">{sentences}</strong>{' '}
                {en ? 'sent' : 'câu'}
              </span>
            </div>
          </div>

          <div id={id + '-count'} className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold tabular-nums text-ink">
              {words}
              {targetRange ? (
                <span className="font-normal text-ink-muted">
                  {' '}
                  / {targetRange} {en ? 'words' : 'từ'}
                </span>
              ) : (
                <span className="font-normal text-ink-muted"> {en ? 'words' : 'từ'}</span>
              )}
            </span>
            {rangeLabel && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${rangeTone}`}
              >
                {rangeLabel}
              </span>
            )}
          </div>
        </div>

        {progressGoal > 0 && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/70" aria-hidden="true">
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-200 ${barTone}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </div>

      {/* Editorial Writing Sheet */}
      <textarea
        ref={textareaRef}
        data-learning-input
        id={id}
        lang="en"
        value={value}
        onChange={event => onChange(event.target.value)}
        disabled={disabled}
        maxLength={maxLength}
        aria-describedby={id + '-count ' + id + '-status'}
        spellCheck
        className="min-h-[23rem] w-full flex-1 resize-y border-0 bg-surface px-5 py-5 font-inherit text-[1.0625rem] leading-[1.8] text-ink placeholder:font-inherit placeholder:text-ink-muted/65 focus:outline-none disabled:cursor-default disabled:bg-surface-muted/35 sm:min-h-[27rem] sm:px-7 sm:py-6"
        placeholder={
          en
            ? 'Start drafting your response in clear, structured English…'
            : 'Bắt đầu viết bài bằng tiếng Anh tại đây (có thể bấm chèn nhanh cụm từ nối bên trái)…'
        }
      />

      {/* Docked Sheet Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-muted/35 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 text-xs text-ink-muted">
          <span id={id + '-status'} role="status" aria-live="polite" className="font-medium">
            {status}
          </span>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span className="shrink-0 tabular-nums opacity-80">
            {value.length.toLocaleString(en ? 'en-GB' : 'vi-VN')} /{' '}
            {maxLength.toLocaleString(en ? 'en-GB' : 'vi-VN')}
          </span>
        </div>
        {footerActions && <div className="flex flex-wrap items-center gap-2">{footerActions}</div>}
      </div>
    </div>
  );
}
