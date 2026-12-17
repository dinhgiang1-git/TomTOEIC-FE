import { useEffect, useRef, useState } from 'react';
import { cx } from '../../lib/ui-variants';

export type DiagnosticQuestionView = {
  id: string;
  part: number;
  prompt: string;
  passage?: string | null;
  audioUrl?: string | null;
  imageUrl?: string | null;
  options: { key: string; text: string }[];
};
export function DiagnosticQuestion({
  question,
  position,
  selected,
  disabled,
  en,
  onSelect,
}: {
  question: DiagnosticQuestionView;
  position: number;
  selected: string | null;
  disabled: boolean;
  en: boolean;
  onSelect: (key: string) => void;
}) {
  const [mediaError, setMediaError] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = audio.current;
    return () => element?.pause();
  }, []);
  const t = (vi: string, english: string) => (en ? english : vi);
  const control = `diagnostic-question-${question.id}`;
  const compact = question.part <= 2 && question.options.every(option => !option.text.trim());
  return (
    <div className="grid min-w-0 gap-4">
      <div className={cx('grid min-w-0 gap-5', question.passage && 'lg:grid-cols-2')}>
        {(question.passage || question.imageUrl || question.audioUrl) && (
          <section
            className="grid min-w-0 content-start gap-4 rounded-control border border-line bg-surface-muted p-4"
            aria-label={t('Dữ liệu câu hỏi', 'Question material')}
          >
            {question.imageUrl && (
              <img
                src={question.imageUrl}
                alt={t(`Ảnh câu hỏi ${position}`, `Image for question ${position}`)}
                onError={() => setMediaError(true)}
                className="mx-auto max-h-72 max-w-full rounded-control object-contain"
              />
            )}
            {question.audioUrl && (
              <audio
                ref={audio}
                key={question.id}
                controls
                preload="none"
                src={question.audioUrl}
                onError={() => setMediaError(true)}
                className="w-full min-w-0"
                aria-label={t(`Audio câu hỏi ${position}`, `Audio for question ${position}`)}
              />
            )}
            {question.passage && (
              <div
                lang="en"
                className="max-h-[30rem] overflow-y-auto whitespace-pre-wrap text-learning leading-relaxed [overflow-wrap:anywhere]"
                tabIndex={0}
              >
                {question.passage}
              </div>
            )}
            {mediaError && (
              <p className="m-0 border-l-2 border-warning pl-3 text-ui text-ink-muted" role="alert">
                {t(
                  'Chưa tải được ảnh hoặc âm thanh. Bạn có thể tải lại bài để thử kết nối.',
                  'An image or audio could not load. Reload the assessment to retry the connection.'
                )}
              </p>
            )}
          </section>
        )}
        <fieldset
          disabled={disabled}
          className={cx(
            'm-0 grid min-w-0 content-start gap-3 border-0 p-0 disabled:opacity-65',
            compact && 'grid-cols-3 sm:grid-cols-4'
          )}
        >
          <legend
            id={control}
            className="col-span-full mb-4 w-full text-learning font-semibold [overflow-wrap:anywhere]"
            lang="en"
          >
            {question.prompt}
          </legend>
          {question.options.map(option => (
            <label
              key={option.key}
              className={cx(
                'flex min-h-14 cursor-pointer items-start gap-3 rounded-control border px-4 py-3 text-learning transition-colors duration-150 motion-reduce:transition-none',
                selected === option.key
                  ? 'border-link bg-accent/40'
                  : 'border-line bg-surface hover:bg-surface-muted',
                disabled && 'cursor-default',
                compact && 'items-center justify-center px-3'
              )}
            >
              <input
                type="radio"
                name={control}
                value={option.key}
                checked={selected === option.key}
                onChange={() => onSelect(option.key)}
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--app-action)]"
              />
              <span className="shrink-0 font-semibold">{option.key}.</span>
              <span lang="en" className="min-w-0 [overflow-wrap:anywhere]">
                {option.text}
              </span>
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
