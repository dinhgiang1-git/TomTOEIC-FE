'use client';

import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ProgressBar } from './ui/progress-bar';

export function BookTopicProgress({ slug, wordCount, percent: apiPercent, remote }: { slug: string; wordCount: number; percent?: number; remote?: boolean }) {
  const { progress } = useProgress();
  const { ui } = usePreferences();
  const lesson = progress.lessons[slug]?.value;
  let percent = 0;
  if (lesson?.knownWords) {
    percent = wordCount > 0 ? Math.round((100 * Object.values(lesson.knownWords).filter(Boolean).length) / wordCount) : 0;
  } else if (lesson?.completed) {
    percent = 100;
  } else if (lesson && wordCount > 0) {
    const steps = lesson.stage === 'cards' ? lesson.card : wordCount + Object.keys(lesson.answers).length;
    percent = Math.max(0, Math.min(99, Math.round((100 * steps) / (wordCount * 2))));
  }

  if (remote && apiPercent === undefined) return <span className="mt-auto text-sm text-ink-muted" role="status">…</span>;
  percent = Math.max(0, Math.min(100, apiPercent ?? percent));
  return (
    <span className="mt-auto grid grid-cols-[minmax(0,1fr)_3ch] items-center gap-[0.65rem] text-right text-caption tabular-nums">
      <ProgressBar max={100} value={percent} aria-label={ui('topicProgress')} />
      <span aria-hidden="true">{percent}%</span>
    </span>
  );
}
