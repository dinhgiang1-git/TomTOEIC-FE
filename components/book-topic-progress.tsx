'use client';

import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ProgressBar } from './ui/progress-bar';
import { CheckCheck } from 'lucide-react';

export function BookTopicProgress({
  slug,
  wordCount,
  percent: apiPercent,
  remote,
}: {
  slug: string;
  wordCount: number;
  percent?: number;
  remote?: boolean;
}) {
  const { progress } = useProgress();
  const { ui, preferences } = usePreferences();
  const en = preferences.language === 'en';
  const lesson = progress.lessons[slug]?.value;
  let percent = 0;
  if (lesson?.knownWords) {
    percent =
      wordCount > 0
        ? Math.round((100 * Object.values(lesson.knownWords).filter(Boolean).length) / wordCount)
        : 0;
  } else if (lesson?.completed) {
    percent = 100;
  } else if (lesson && wordCount > 0) {
    const steps =
      lesson.stage === 'cards' ? lesson.card : wordCount + Object.keys(lesson.answers).length;
    percent = Math.max(0, Math.min(99, Math.round((100 * steps) / (wordCount * 2))));
  }

  if (remote && apiPercent === undefined)
    return (
      <span
        className="mt-auto grid min-h-12 content-end gap-2 text-caption text-ink-muted"
        role="status"
      >
        {en ? 'Syncing progress…' : 'Đang đồng bộ tiến độ…'}
      </span>
    );
  percent = Math.max(0, Math.min(100, apiPercent ?? percent));
  return (
    <span className="mt-auto grid min-h-12 content-end gap-2 text-caption tabular-nums">
      <span className="flex items-center justify-between gap-2">
        <span
          className={
            percent === 100
              ? 'inline-flex items-center gap-1.5 font-semibold text-link'
              : 'text-ink-muted'
          }
        >
          {percent === 100 && <CheckCheck size={15} aria-hidden="true" />}
          {percent === 100 ? (en ? 'Completed' : 'Đã hoàn thành') : en ? 'Known words' : 'Đã thuộc'}
        </span>
        <strong className={percent === 100 ? 'text-link' : 'text-ink'}>{percent}%</strong>
      </span>
      <ProgressBar max={100} value={percent} aria-label={ui('topicProgress')} />
    </span>
  );
}
