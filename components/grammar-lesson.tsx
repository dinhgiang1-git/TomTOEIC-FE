'use client';

import { BookOpen, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { GrammarPatternStudy } from './grammar-pattern-study';
import type { GrammarLessonPreview } from '../lib/grammar-catalog';
import type { GrammarPattern } from '../lib/grammar-patterns';
import { cx } from '../lib/ui-variants';
import { GrammarExercise } from './grammar-exercise';
import { usePreferences } from './preferences-provider';
import { SpeakButton } from './speak-button';
import { Button } from './ui/button';
import { ButtonLink } from './ui/button-link';
import { Card } from './ui/card';
import { ProgressBar } from './ui/progress-bar';

export const grammarProgressKey = 'tomtoeic/grammar-progress/v1';

export type GrammarProgressMap = Record<string, number[]>;

export function readGrammarProgress(): GrammarProgressMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(grammarProgressKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as GrammarProgressMap) : {};
  } catch {
    return {};
  }
}

export function writeGrammarProgress(next: GrammarProgressMap) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(grammarProgressKey, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function GrammarLessonView({
  levelSlug,
  lesson,
  lessonNumber,
  patterns,
  prevLesson,
  nextLesson,
  progressId,
  bookSlug,
  bookTitle,
  bookHref,
}: {
  levelSlug: string;
  progressId?: string;
  bookSlug?: string;
  bookTitle?: string;
  bookHref?: string;
  lesson: GrammarLessonPreview;
  lessonNumber: number;
  patterns: GrammarPattern[];
  prevLesson?: GrammarLessonPreview & { position?: number };
  nextLesson?: GrammarLessonPreview & { position?: number };
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);

  const storageId = progressId ?? lesson.slug;
  const [learnedIndices, setLearnedIndices] = useState<number[]>([]);
  const router = useRouter();
  const search = useSearchParams();
  const patternNumber = Number(search.get('pattern'));
  const activeIndex = Number.isInteger(patternNumber) && patternNumber > 0 && patternNumber <= patterns.length ? patternNumber - 1 : null;
  function setActiveIndex(index: number | null) {
    const params = new URLSearchParams(search.toString());
    params.set('lesson', lesson.slug);
    if (index === null) params.delete('pattern');
    else params.set('pattern', String(index + 1));
    router.push(`/ngu-phap/${levelSlug}/?${params}`, { scroll: false });
  }

  useEffect(() => {
    const map = readGrammarProgress();
    setLearnedIndices(Array.isArray(map[storageId]) ? map[storageId] : []);
  }, [storageId]);

  function toggleLearned(index: number) {
    setLearnedIndices(current => {
      const exists = current.includes(index);
      const updated = exists
        ? current.filter(item => item !== index)
        : [...current, index].sort((a, b) => a - b);
      const all = readGrammarProgress();
      all[storageId] = updated;
      writeGrammarProgress(all);
      return updated;
    });
  }

  const learnedCount = learnedIndices.filter(idx => idx >= 0 && idx < patterns.length).length;
  const percent = patterns.length > 0 ? Math.round((learnedCount / patterns.length) * 100) : 0;
  const lessonNavigation = (prevLesson || nextLesson) && (
        <nav
          aria-label={label('Điều hướng bài ngữ pháp', 'Grammar lesson navigation')}
          className="mt-6 flex flex-wrap items-center justify-between gap-3"
        >
          {prevLesson && (
            <ButtonLink
              variant="secondary"
              size="sm"
              href={`/ngu-phap/${levelSlug}/?book=${encodeURIComponent(bookSlug ?? levelSlug)}&lesson=${encodeURIComponent(prevLesson.slug)}${activeIndex !== null ? "&pattern=1" : ""}`}
              className="max-w-full"
            >
              <ChevronLeft size={16} aria-hidden="true" />
              <span className="text-start whitespace-normal break-words">{label('Bài', 'Lesson')} {prevLesson.position ?? lessonNumber - 1} · {prevLesson.title}</span>
            </ButtonLink>
          )}
          {nextLesson && (
            <ButtonLink
              variant="secondary"
              size="sm"
              href={`/ngu-phap/${levelSlug}/?book=${encodeURIComponent(bookSlug ?? levelSlug)}&lesson=${encodeURIComponent(nextLesson.slug)}${activeIndex !== null ? "&pattern=1" : ""}`}
              className="ms-auto max-w-full"
            >
              <span className="text-start whitespace-normal break-words">{label('Bài', 'Lesson')} {nextLesson.position ?? lessonNumber + 1} · {nextLesson.title}</span>
              <ChevronRight size={16} aria-hidden="true" />
            </ButtonLink>
          )}
        </nav>
      );
  if (activeIndex !== null) return <>
  <GrammarPatternStudy
    key={lesson.slug}
    lessonSlug={lesson.slug} lessonTitle={lesson.title} lessonNumber={lessonNumber}
    bookTitle={bookTitle ?? label(`Ngữ pháp ${levelSlug.toUpperCase()}`, `${levelSlug.toUpperCase()} grammar`)}
    bookHref={bookHref ?? `/ngu-phap/${levelSlug}/`}
    patterns={patterns} activeIndex={activeIndex} learnedIndices={learnedIndices}
    onSelect={setActiveIndex} onBack={() => setActiveIndex(null)}
    onToggleLearned={() => toggleLearned(activeIndex)}
  />
  {lessonNavigation}
  </>;

  return (
    <>
      <Card padding="lg" className="mb-5 grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-bold">{label('Tiến độ bài học', 'Lesson progress')}</h2>
          <span className="text-sm tabular-nums text-ink-muted">
            {learnedCount}/{patterns.length} {label('mẫu', 'patterns')}
          </span>
        </div>
        <ProgressBar
          value={learnedCount}
          max={Math.max(1, patterns.length)}
          aria-label={label('Tiến độ bài học', 'Lesson progress')}
        />
        <span className="text-end text-xs text-ink-muted">
          {percent}% {label('hoàn thành', 'complete')}
        </span>
      </Card>

      <div className="grid gap-4 @[42rem]:grid-cols-2">
        {patterns.map((pattern, index) => {
          const isLearned = learnedIndices.includes(index);
          return (
            <div className="notebook-card-hit" key={`${lesson.slug}-${index}`}><article
              className="notebook-card flex h-full min-h-[10.5rem] flex-col overflow-hidden rounded-[0.8rem] border border-edge bg-surface shadow-card"
            >
              <button
                type="button"
                onClick={() => setActiveIndex(index)}
                className={cx(
                  'grid w-full flex-1 cursor-pointer grid-cols-1 items-center gap-4 border-0 px-5 py-5 text-start font-inherit text-inherit transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-[var(--app-focus)] @[28rem]:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)_auto]',
                  isLearned
                    ? 'bg-[var(--app-answer-correct-bg)]/45 hover:bg-[var(--app-answer-correct-bg)]/70'
                    : 'bg-[color-mix(in_srgb,var(--app-surface-muted)_65%,var(--app-surface))] hover:bg-accent/35',
                )}
              >
                <div className="text-center">
                  <span className="mb-1.5 inline-flex items-center justify-center gap-1 text-xs tabular-nums text-ink-muted">
                    {index + 1}.
                    {isLearned && (
                      <Check
                        size={13}
                        strokeWidth={2.5}
                        className="text-[var(--app-answer-correct-ink)]"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <strong className="block text-[1.04rem] font-bold leading-snug text-ink [overflow-wrap:anywhere]">
                    <span className="notebook-card-mark">{pattern.formula}</span>
                  </strong>
                </div>
                <p className="m-0 line-clamp-4 text-ui leading-relaxed text-ink-muted">
                  {pattern.explanation}
                </p>
                <ChevronRight
                  size={16}
                  className="hidden shrink-0 text-ink-muted @[28rem]:block"
                  aria-hidden="true"
                />
              </button>
            </article></div>
          );
        })}
      </div>

      {!bookSlug && lesson.slug === 'present-simple' && <GrammarExercise />}

      {lessonNavigation}


    </>
  );
}
