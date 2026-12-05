'use client';

import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';

export function BookTopicProgress({ slug, wordCount }: { slug: string; wordCount: number }) {
  const { progress } = useProgress();
  const { ui } = usePreferences();
  const lesson = progress.lessons[slug]?.value;
  let percent = 0;
  if (lesson?.knownWords) {
    percent = wordCount > 0 ? Math.round(100 * Object.values(lesson.knownWords).filter(Boolean).length / wordCount) : 0;
  } else if (lesson?.completed) {
    percent = 100;
  } else if (lesson && wordCount > 0) {
    const steps = lesson.stage === 'cards' ? lesson.card : wordCount + Object.keys(lesson.answers).length;
    percent = Math.max(0, Math.min(99, Math.round(100 * steps / (wordCount * 2))));
  }

  return <span className="book-topic-progress">
    <progress max={100} value={percent} aria-label={ui('topicProgress')} />
    <span aria-hidden="true">{percent}%</span>
  </span>;
}
