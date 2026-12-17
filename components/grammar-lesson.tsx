'use client';
import { usePremiumPrompt } from './premium-prompt';

import { BookOpen, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  computeLessonProgress,
  computePatternProgress,
  grammarProgressEvent,
  readGrammarProgressV2,
  updatePatternProgress,
  type LessonProgressMap,
  type PatternProgressPatch,
} from '../lib/grammar-progress';
import { ProgressRing } from './ui/progress-ring';
import { ReturnHighlight } from './return-highlight';
import { rememberReturnedCard } from '../lib/return-highlight';
import { GrammarBossQuiz } from './grammar-boss-quiz';
import { GrammarPatternStudy } from './grammar-pattern-study';
import { StableContent } from './ui/stable-content';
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

export function GrammarLessonView({
  lessonId,
  signed,
  bossLabel,
  onChecked,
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
  patternNumber: requestedPatternNumber,
}: {
  lessonId?: string;
  signed?: boolean;
  bossLabel?: string;
  onChecked?: () => void;
  levelSlug: string;
  progressId?: string;
  bookSlug?: string;
  bookTitle?: string;
  bookHref?: string;
  patternNumber?: number;
  lesson: GrammarLessonPreview;
  lessonNumber: number;
  patterns: GrammarPattern[];
  prevLesson?: GrammarLessonPreview & { position?: number; locked?: boolean };
  nextLesson?: GrammarLessonPreview & { position?: number; locked?: boolean };
}) {
  const { preferences } = usePreferences();
  const promptPremium = usePremiumPrompt();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);

  const [bossOpen, setBossOpen] = useState(false);
  const storageId = progressId ?? lesson.slug;
  const [learnedIndices, setLearnedIndices] = useState<number[]>([]);
  const [patternProgress, setPatternProgress] = useState<LessonProgressMap>({});
  const recordsRef = useRef<LessonProgressMap>({});
  const learnedRef = useRef<number[]>([]);
  const [progressError, setProgressError] = useState(false);
  const [lastLearnedIndex, setLastLearnedIndex] = useState<number | null>(null);
  const [masteryEpoch, setMasteryEpoch] = useState(0);
  const [loadedStorageId, setLoadedStorageId] = useState(storageId);
  if (loadedStorageId !== storageId) {
    setLoadedStorageId(storageId);
    setPatternProgress({});
    recordsRef.current = {};
    setLearnedIndices([]);
    learnedRef.current = [];
    setLastLearnedIndex(null);
    setMasteryEpoch(0);
    setProgressError(false);
  }
  const router = useRouter();
  const search = useSearchParams();
  const patternNumber = requestedPatternNumber ?? Number(search.get('pattern'));
  const activeIndex =
    Number.isInteger(patternNumber) && patternNumber > 0 && patternNumber <= patterns.length
      ? patternNumber - 1
      : null;
  const patternScope = `grammar-patterns:${bookSlug ?? levelSlug}:${lesson.slug}`;
  useEffect(() => {
    if (activeIndex !== null) rememberReturnedCard(patternScope, String(activeIndex));
  }, [activeIndex, patternScope]);
  function setActiveIndex(index: number | null) {
    const params = new URLSearchParams(search.toString());
    params.delete('reviewPattern');
    params.set('lesson', lesson.slug);
    if (index === null) params.delete('pattern');
    else params.set('pattern', String(index + 1));
    router.push(`/ngu-phap/${levelSlug}/?${params}`, { scroll: false });
  }

  useEffect(() => {
    const sync = () => {
      const records = readGrammarProgressV2().lessons[storageId] ?? {};
      const indices = Object.keys(records)
        .map(Number)
        .filter(i => Number.isInteger(i) && i >= 0 && i < patterns.length && records[i].mastered);
      recordsRef.current = records;
      setPatternProgress(records);
      learnedRef.current = indices;
      setLearnedIndices(indices);
    };
    sync();
    window.addEventListener(grammarProgressEvent, sync);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener(grammarProgressEvent, sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, [storageId, patterns.length]);
  const saveProgress = useCallback(
    (index: number, patch: PatternProgressPatch) => {
      if (!Number.isInteger(index) || index < 0 || index >= patterns.length) return false;
      const before = computeLessonProgress(recordsRef.current, patterns.length);
      const result = updatePatternProgress(storageId, index, patch);
      if (!result.ok) {
        setProgressError(true);
        return false;
      }
      const records = result.progress.lessons[storageId] ?? {};
      const indices = Object.keys(records)
        .map(Number)
        .filter(i => i >= 0 && i < patterns.length && records[i].mastered);
      setProgressError(false);
      recordsRef.current = records;
      setPatternProgress(records);
      learnedRef.current = indices;
      setLearnedIndices(indices);
      const after = computeLessonProgress(records, patterns.length);
      if (!before.masteredCount || before.masteredCount !== after.masteredCount)
        setLastLearnedIndex(result.record?.mastered ? index : null);
      if (before.masteredCount < patterns.length && after.masteredCount === patterns.length)
        setMasteryEpoch(value => value + 1);
      return true;
    },
    [storageId, patterns.length]
  );
  function saveLearned(index: number, markOnly = false) {
    if (markOnly && learnedRef.current.includes(index)) return true;
    return saveProgress(index, { mastered: !learnedRef.current.includes(index) });
  }
  function toggleLearned(index: number) {
    return saveLearned(index);
  }
  const lessonProgress = computeLessonProgress(patternProgress, patterns.length);
  const learnedCount = lessonProgress.masteredCount,
    percent = lessonProgress.percent;
  const lessonNavigation = (prevLesson || nextLesson) && (
    <nav
      aria-label={label('Điều hướng bài ngữ pháp', 'Grammar lesson navigation')}
      className="mt-6 flex flex-wrap items-center justify-between gap-3"
    >
      {prevLesson && (
        <ButtonLink
          variant="secondary"
          size="sm"
          aria-haspopup={prevLesson.locked ? 'dialog' : undefined}
          onClick={
            prevLesson.locked
              ? event => promptPremium('grammar', prevLesson.title, event)
              : undefined
          }
          href={
            prevLesson.locked
              ? '/nang-cap/?from=grammar'
              : `/ngu-phap/${levelSlug}/?book=${encodeURIComponent(bookSlug ?? levelSlug)}&lesson=${encodeURIComponent(prevLesson.slug)}${activeIndex !== null ? '&pattern=1' : ''}`
          }
          scroll={false}
          className="max-w-full"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          <span className="text-start whitespace-normal break-words">
            {prevLesson.locked && 'Premium · '}
            {label('Bài', 'Lesson')} {prevLesson.position ?? lessonNumber - 1} · {prevLesson.title}
          </span>
        </ButtonLink>
      )}
      {nextLesson && (
        <ButtonLink
          variant="secondary"
          size="sm"
          aria-haspopup={nextLesson.locked ? 'dialog' : undefined}
          onClick={
            nextLesson.locked
              ? event => promptPremium('grammar', nextLesson.title, event)
              : undefined
          }
          href={
            nextLesson.locked
              ? '/nang-cap/?from=grammar'
              : `/ngu-phap/${levelSlug}/?book=${encodeURIComponent(bookSlug ?? levelSlug)}&lesson=${encodeURIComponent(nextLesson.slug)}${activeIndex !== null ? '&pattern=1' : ''}`
          }
          scroll={false}
          className="ms-auto max-w-full"
        >
          <span className="text-start whitespace-normal break-words">
            {nextLesson.locked && 'Premium · '}
            {label('Bài', 'Lesson')} {nextLesson.position ?? lessonNumber + 1} · {nextLesson.title}
          </span>
          <ChevronRight size={16} aria-hidden="true" />
        </ButtonLink>
      )}
    </nav>
  );
  const [studyEpoch, resetStudy] = useState(0);
  const reviewQuiz = bossOpen && lessonId && (
    <GrammarBossQuiz
      key={lessonId}
      lessonId={lessonId}
      signed={signed}
      onChecked={onChecked}
      storageId={storageId}
      patterns={patterns}
      onClose={() => setBossOpen(false)}
      onReview={i => {
        if (i < 0) return;
        setBossOpen(false);
        resetStudy(x => x + 1);
        setActiveIndex(i);
      }}
      onNext={
        nextLesson
          ? () =>
              nextLesson.locked
                ? promptPremium('grammar', nextLesson.title)
                : router.push(
                    '/ngu-phap/' +
                      levelSlug +
                      '/?book=' +
                      encodeURIComponent(bookSlug ?? levelSlug) +
                      '&lesson=' +
                      encodeURIComponent(nextLesson.slug) +
                      '&pattern=1'
                  )
          : undefined
      }
    />
  );
  const progressNotice = progressError && (
    <p role="alert" className="text-ui text-danger">
      {label(
        'Chưa lưu được tiến độ trên trình duyệt. Bạn thử đánh dấu lại nhé.',
        'Could not save progress in this browser. Please try marking it again.'
      )}
    </p>
  );
  if (activeIndex !== null)
    return (
      <>
        {progressNotice}
        <StableContent reserve="pending">
          <div hidden={bossOpen} inert={bossOpen}>
            <GrammarPatternStudy
              key={studyEpoch}
              bossLabel={bossLabel}
              active={!bossOpen}
              onBoss={lessonId ? () => setBossOpen(true) : undefined}
              lessonSlug={lesson.slug}
              lessonTitle={lesson.title}
              lessonNumber={lessonNumber}
              bookTitle={
                bookTitle ??
                label(`Ngữ pháp ${levelSlug.toUpperCase()}`, `${levelSlug.toUpperCase()} grammar`)
              }
              bookHref={bookHref ?? `/ngu-phap/${levelSlug}/`}
              patterns={patterns}
              activeIndex={activeIndex}
              learnedIndices={learnedIndices}
              patternProgress={patternProgress}
              onPatternProgress={saveProgress}
              onSelect={setActiveIndex}
              onBack={() => setActiveIndex(null)}
              onToggleLearned={() => toggleLearned(activeIndex)}
              onMarkLearned={() => saveLearned(activeIndex, true)}
              lastLearnedIndex={lastLearnedIndex}
              masteryEpoch={masteryEpoch}
              nextLessonHref={
                nextLesson?.locked
                  ? '/nang-cap/?from=grammar'
                  : nextLesson
                    ? `/ngu-phap/${levelSlug}/?book=${encodeURIComponent(bookSlug ?? levelSlug)}&lesson=${encodeURIComponent(nextLesson.slug)}&pattern=1`
                    : undefined
              }
            />
          </div>
          {reviewQuiz}
        </StableContent>
        {!bossOpen && lessonNavigation}
      </>
    );

  if (reviewQuiz) return reviewQuiz;
  return (
    <>
      {lessonId && (
        <Button className="mb-4" onClick={() => setBossOpen(true)}>
          ★ {label('Tổng ôn trộn mẫu', 'Lesson Boss Quiz')} ·{' '}
          {bossLabel ||
            label('Trộn ' + patterns.length + ' mẫu', 'Mix ' + patterns.length + ' patterns')}
        </Button>
      )}
      {progressNotice}
      <Card padding="lg" className="mb-5 grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-bold">{label('Tiến độ bài học', 'Lesson progress')}</h2>
          <span className="text-sm tabular-nums text-ink-muted">
            {label('Đã nắm', 'Mastered')} {learnedCount}/{patterns.length}{' '}
            {label('mẫu', 'patterns')}
          </span>
        </div>
        <ProgressBar
          value={percent}
          max={100}
          aria-label={label('Tiến độ bài học', 'Lesson progress')}
        />
        <span className="text-end text-xs text-ink-muted">
          {percent}% {label('hoàn thành', 'complete')}
        </span>
      </Card>

      <ReturnHighlight scope={patternScope} className="grid gap-4 @[42rem]:grid-cols-2">
        {patterns.map((pattern, index) => {
          const isLearned = learnedIndices.includes(index);
          const patternPercent = computePatternProgress(patternProgress[index]);
          return (
            <div className="notebook-card-hit" key={`${lesson.slug}-${index}`}>
              <article
                data-return-card={String(index)}
                className="return-highlight-card notebook-card sketch-surface flex h-full min-h-[10.5rem] flex-col overflow-hidden rounded-[0.8rem] border-2 border-edge bg-surface shadow-card dark:border-edge/85"
              >
                <button
                  type="button"
                  data-return-open
                  onClick={() => setActiveIndex(index)}
                  className={cx(
                    'return-highlight-face grid w-full flex-1 cursor-pointer grid-cols-1 items-center gap-4 border-0 px-5 py-5 text-start font-inherit text-inherit transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-[var(--app-focus)] @[28rem]:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)_auto_auto]',
                    isLearned
                      ? 'bg-[var(--app-answer-correct-bg)]/45 hover:bg-[var(--app-answer-correct-bg)]/70'
                      : 'bg-[color-mix(in_srgb,var(--app-surface-muted)_65%,var(--app-surface))] hover:bg-accent/35'
                  )}
                >
                  <div className="text-center">
                    <span className="mb-1.5 inline-flex items-center justify-center gap-1 text-xs tabular-nums text-ink-muted">
                      {index + 1}.
                      {!isLearned && patternPercent > 0 && (
                        <ProgressRing
                          value={patternPercent}
                          label={label(
                            `Đang học ${patternPercent}%`,
                            `In progress ${patternPercent}%`
                          )}
                        />
                      )}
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
                      {pattern.formula}
                    </strong>
                  </div>
                  <p className="m-0 line-clamp-4 text-ui leading-relaxed text-ink-muted">
                    {pattern.explanation}
                  </p>
                  <span
                    className={cx('text-caption', isLearned ? 'text-success' : 'text-ink-muted')}
                  >
                    {isLearned
                      ? label('✓ Đã nắm', '✓ Mastered')
                      : patternPercent > 0
                        ? label(`Đang học · ${patternPercent}%`, `In progress · ${patternPercent}%`)
                        : label('Chưa bắt đầu', 'Not started')}
                  </span>
                  <ChevronRight
                    size={16}
                    className="hidden shrink-0 text-ink-muted @[28rem]:block"
                    aria-hidden="true"
                  />
                </button>
              </article>
            </div>
          );
        })}
      </ReturnHighlight>

      {!bookSlug && lesson.slug === 'present-simple' && <GrammarExercise />}

      {lessonNavigation}
    </>
  );
}
