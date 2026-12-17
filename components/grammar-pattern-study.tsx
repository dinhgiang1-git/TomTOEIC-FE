'use client';

import { GrammarIcon } from './ui/page-icons';
import Link from 'next/link';
import { BookOpen, Check, ChevronRight, Trophy } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  countPlayableTranslations,
  hasNewPracticeAvailable,
  computeLessonProgress,
  computePatternProgress,
  practiceProgressPatch,
  type LessonProgressMap,
  type PatternProgressPatch,
  type PracticeProgress,
} from '../lib/grammar-progress';
import { ProgressRing } from './ui/progress-ring';
import type { GrammarPattern } from '../lib/grammar-patterns';
import { loadGrammarLearning } from '../lib/grammar-api';
import type { GrammarLearningContent } from '../lib/grammar-learning';
import { useGrammarResource } from './use-grammar-resource';
import { ApiFeedback } from './api-feedback';
import { grammarLearningContent } from '../lib/grammar-learning';
import { cx } from '../lib/ui-variants';
import { LessonMasteryBanner } from './study/lesson-mastery-banner';
import { GrammarPracticeModes } from './grammar-practice-modes';
import { GrammarStudyNote } from './grammar-study-note';
import { usePreferences } from './preferences-provider';
import { SpeakButton, stopPronunciation } from './speak-button';
import { Button } from './ui/button';
import { PanelSkeleton } from './ui/loading-skeleton';
import { useStableHeight } from './study/use-stable-height';
import { Card } from './ui/card';
import { ProgressBar } from './ui/progress-bar';
import { GrammarFormulaBlueprint } from './grammar-formula-blueprint';
import { GrammarExamplePanel } from './grammar-example-panel';
import { loadGrammarStudio, type GrammarStudio } from '../lib/grammar-studio-api';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';

export function GrammarPatternStudy({
  active = true,
  onBoss,
  bossLabel,
  lessonSlug,
  lessonTitle,
  lessonNumber,
  bookTitle,
  bookHref,
  patterns,
  activeIndex,
  learnedIndices,
  onSelect,
  onBack,
  onToggleLearned,
  onMarkLearned,
  lastLearnedIndex,
  masteryEpoch,
  nextLessonHref,
  patternProgress,
  onPatternProgress,
}: {
  active?: boolean;
  bossLabel?: string;
  onBoss?: () => void;
  lessonSlug: string;
  lessonTitle: string;
  lessonNumber: number;
  bookTitle?: string;
  bookHref?: string;
  patterns: GrammarPattern[];
  activeIndex: number;
  patternProgress?: LessonProgressMap;
  onPatternProgress?: (index: number, patch: PatternProgressPatch) => boolean;
  learnedIndices: number[];
  onSelect: (index: number) => void;
  onBack: () => void;
  onToggleLearned: () => boolean | void;
  onMarkLearned?: () => boolean | void;
  lastLearnedIndex?: number | null;
  masteryEpoch?: number;
  nextLessonHref?: string;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);
  const pattern = patterns[activeIndex];
  const remote = useGrammarResource<GrammarLearningContent>(
    pattern.apiPath ?? null,
    loadGrammarLearning
  );
  const studio = useGrammarResource<GrammarStudio>(pattern.apiId ?? null, loadGrammarStudio);
  const blueprint = studio.data?.availability === 'ready' ? studio.data.blueprint : undefined;
  const [lastContent, setLastContent] = useState<GrammarLearningContent>();
  if (remote.data && remote.data !== lastContent) setLastContent(remote.data);
  const headerSize = useStableHeight();
  const panelSize = useStableHeight();
  const fallbackExamples = pattern.example
    ? [{ english: pattern.example, vietnamese: pattern.translation }]
    : [];
  const content: GrammarLearningContent = pattern.apiPath
    ? (remote.data ??
      lastContent ?? {
        title: pattern.formula,
        goal: '',
        takeaway: pattern.formula,
        explanation: pattern.explanation,
        examples: fallbackExamples,
        exercises: [],
      })
    : grammarLearningContent(lessonSlug, activeIndex, pattern);
  const loadingRemote = !!pattern.apiPath && !remote.data && !remote.error;
  const initialLoading = loadingRemote && !lastContent;
  const remoteError = !!pattern.apiPath && !!remote.error && !remote.data;
  const [step, setStep] = useState(0);
  const [exampleIndex, setExampleIndex] = useState(0);
  const patternKey = pattern.apiId ?? pattern.formula;
  const [displayedPattern, setDisplayedPattern] = useState(patternKey);
  // Reset only lesson content; keep the outline and its scroll position mounted.
  if (displayedPattern !== patternKey) {
    setDisplayedPattern(patternKey);
    setStep(0);
    setExampleIndex(0);
  }
  const pendingScroll = useRef<{ x: number; y: number } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const learned = learnedIndices.includes(activeIndex);
  const example = content.examples[exampleIndex] ?? content.examples[0];
  const steps = [
    label('Hiểu quy tắc', 'Understand'),
    label('Xem ví dụ', 'Examples'),
    label('Luyện tập', 'Practise'),
  ];
  const records = patternProgress ?? {};
  const record = records[activeIndex];
  const lessonProgress = computeLessonProgress(records, patterns.length);
  const learnedCount = patternProgress
    ? lessonProgress.masteredCount
    : learnedIndices.filter(index => index >= 0 && index < patterns.length).length;
  const lessonPercent = patternProgress
    ? lessonProgress.percent
    : Math.round((learnedCount / Math.max(1, patterns.length)) * 100);
  const readyToTrack =
    active && !loadingRemote && !remoteError && (!pattern.apiPath || !!remote.data);
  const saveProgress = useCallback(
    (patch: PatternProgressPatch) => onPatternProgress?.(activeIndex, patch),
    [onPatternProgress, activeIndex]
  );
  const practiceAvailability = useCallback(
    (available: boolean | undefined) => {
      if (readyToTrack)
        saveProgress(
          available === undefined
            ? { practiceKnown: false }
            : { hasPractice: available, practiceKnown: true }
        );
    },
    [readyToTrack, saveProgress]
  );
  const practiceProgress = useCallback(
    (value: PracticeProgress) => {
      if (!readyToTrack) return;
      const patch = practiceProgressPatch(value);
      if (patch) saveProgress(patch);
    },
    [readyToTrack, saveProgress]
  );
  const playableTranslationCount =
    countPlayableTranslations(content) + (content.exercisesByDirection?.['vi-en']?.length ?? 0);
  const metadataKey = JSON.stringify([
    content.examples.length,
    content.exampleKeys,
    playableTranslationCount,
  ]);
  useEffect(() => {
    if (!readyToTrack) return;
    const positive = playableTranslationCount > 0;
    saveProgress({
      totalExamples: content.examples.length,
      exampleKeys:
        content.exampleKeys ?? content.examples.map(e => e.english + '\u0000' + e.vietnamese),
      ...(positive ? { hasPractice: true, practiceKnown: true } : {}),
    });
  }, [readyToTrack, patternKey, metadataKey, saveProgress]);
  useEffect(() => {
    if (!readyToTrack || step !== 1 || !content.examples.length) return;
    saveProgress({ viewedExamples: [Math.min(exampleIndex, content.examples.length - 1)] });
  }, [readyToTrack, step, exampleIndex, patternKey, content.examples.length, saveProgress]);
  useEffect(() => {
    if (!readyToTrack || step !== 0 || record?.ruleRead) return;
    let remaining = 3000,
      started = 0,
      timer: number | undefined;
    const pause = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
        remaining = Math.max(0, remaining - (Date.now() - started));
      }
    };
    const resume = () => {
      pause();
      if (document.hidden) return;
      started = Date.now();
      timer = window.setTimeout(() => {
        timer = undefined;
        saveProgress({ ruleRead: true });
      }, remaining);
    };
    resume();
    document.addEventListener('visibilitychange', resume);
    return () => {
      pause();
      document.removeEventListener('visibilitychange', resume);
    };
  }, [readyToTrack, step, patternKey, record?.ruleRead, saveProgress]);
  const examplesViewed = new Set(record?.viewedExamples ?? []);
  const examplesDone =
    content.examples.length > 0 && examplesViewed.size >= content.examples.length;
  const noPractice = record?.practiceKnown === true && !record.hasPractice;
  const newPractice = hasNewPracticeAvailable(record);
  const studyDone = record?.ruleRead === true && examplesViewed.size >= content.examples.length;
  const hasNextPattern = activeIndex < patterns.length - 1;
  const savedPractice = learned && !newPractice ? (record?.lastResult ?? 'mastered') : undefined;
  const recoverLegacyRound = useCallback(() => {
    if (
      readyToTrack &&
      studyDone &&
      !learned &&
      record?.practiceFinished === undefined &&
      !record?.masterySuppressed &&
      record?.practiceBestRatio === 0.8
    ) {
      saveProgress({ practiceFinished: true, completedModes: ['mix'] });
    }
  }, [readyToTrack, studyDone, learned, record, saveProgress]);
  const resumedPattern = useRef<string | null>(null);
  useEffect(() => {
    if (!readyToTrack || !record || resumedPattern.current === patternKey) return;
    resumedPattern.current = patternKey;
    if (step === 0 && !noPractice && (savedPractice || (studyDone && content.examples.length > 0)))
      setStep(2);
  }, [
    readyToTrack,
    record,
    patternKey,
    step,
    savedPractice,
    noPractice,
    studyDone,
    content.examples.length,
  ]);
  function continuePattern() {
    if (hasNextPattern) selectPattern(activeIndex + 1);
    else onBack();
  }
  function completeAndContinue() {
    if (!readyToTrack) return false;
    const saved = learned ? true : onMarkLearned ? onMarkLearned() : onToggleLearned();
    if (saved === false) return false;
    continuePattern();
    return true;
  }
  const noPracticeContent = (
    <Card padding="lg" className="grid gap-4">
      <h2 className="m-0 text-section font-bold">
        {label(
          'Bài luyện tập cho mẫu này đang được bổ sung',
          'Practice for this pattern is being added'
        )}
      </h2>
      <p className="m-0 max-w-[65ch] text-learning text-ink-muted">
        {label(
          'Bạn chỉ cần hoàn thành phần Quy tắc và Ví dụ là đã nắm trọn mẫu này.',
          'Complete the rule and examples to master this pattern.'
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {!studyDone && (
          <Button variant="primary" onClick={() => chooseStep(content.examples.length ? 1 : 0)}>
            {content.examples.length
              ? label('Quay lại xem ví dụ', 'Back to examples')
              : label('Quay lại quy tắc', 'Back to the rule')}
          </Button>
        )}
        <Button
          variant={studyDone ? 'primary' : 'secondary'}
          onClick={completeAndContinue}
          disabled={!readyToTrack}
        >
          <Check size={16} />
          {hasNextPattern
            ? label('Đánh dấu đã nắm & sang mẫu tiếp', 'Mark as mastered & continue')
            : label('Đánh dấu đã nắm mẫu', 'Mark as mastered')}
          {hasNextPattern && <ChevronRight size={16} />}
        </Button>
      </div>
    </Card>
  );
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    return () => stopPronunciation();
  }, []);
  useLayoutEffect(() => {
    const position = pendingScroll.current;
    if (position) {
      window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' });
      pendingScroll.current = null;
    }
  }, [activeIndex]);
  const goToExample = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(content.examples.length - 1, nextIndex));
      if (clamped === exampleIndex) return;
      stopPronunciation();
      setExampleIndex(clamped);
    },
    [content.examples.length, exampleIndex]
  );
  useEffect(() => {
    if (!readyToTrack || step !== 1 || content.examples.length <= 1) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
          target.closest?.('[role="tablist"],[role="dialog"]'))
      )
        return;
      if (event.key === 'ArrowLeft' && exampleIndex > 0) {
        event.preventDefault();
        goToExample(exampleIndex - 1);
      } else if (event.key === 'ArrowRight' && exampleIndex < content.examples.length - 1) {
        event.preventDefault();
        goToExample(exampleIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readyToTrack, step, content.examples.length, exampleIndex, goToExample]);
  function chooseStep(next: number) {
    if (readyToTrack && step === 0 && next !== 0) saveProgress({ ruleRead: true });
    stopPronunciation();
    setStep(next);
  }
  function selectPattern(index: number) {
    if (index === activeIndex) return;
    pendingScroll.current = { x: window.scrollX, y: window.scrollY };
    stopPronunciation();
    onSelect(index);
  }
  const fullTitle = content.title || pattern.formula;
  const compact = fullTitle.length > 54 || step === 2;
  const headline = compact ? lessonTitle : fullTitle;
  function patternList() {
    return (
      <ol className="grammar-outline-scroll m-0 grid max-h-[min(36rem,68dvh)] list-none gap-1.5 overflow-x-hidden overflow-y-auto p-1 pb-2 pe-2">
        {patterns.map((item, index) => {
          const isCurrent = activeIndex === index;
          const isLearned = learnedIndices.includes(index);
          const itemPercent = computePatternProgress(records[index]);
          return (
            <li key={index}>
              <button
                type="button"
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => selectPattern(index)}
                className={cx(
                  'flex w-full cursor-pointer items-start gap-2.5 rounded-control border px-2.5 py-2.5 text-start text-sm transition-all duration-150',
                  isCurrent
                    ? 'border-link bg-accent/70 text-accent-ink shadow-[2px_2px_0_color-mix(in_srgb,var(--app-link)_45%,transparent)]'
                    : 'border-transparent bg-transparent text-ink-muted hover:border-edge/15 hover:bg-surface-muted/75 hover:text-ink'
                )}
              >
                <span className="mt-0.5 grid w-6 shrink-0 place-items-center font-bold tabular-nums">
                  {isLearned ? (
                    <span className="grid size-5 place-items-center rounded-full bg-success/15 text-success">
                      <Check
                        key={`${index}:learned`}
                        className={lastLearnedIndex === index ? 'check-pop' : undefined}
                        size={13}
                        strokeWidth={2.75}
                        aria-label={label('Đã nắm', 'Learned')}
                      />
                    </span>
                  ) : itemPercent > 0 ? (
                    <ProgressRing
                      value={itemPercent}
                      label={label(`Đang học ${itemPercent}%`, `In progress ${itemPercent}%`)}
                    />
                  ) : (
                    <span
                      className={cx(
                        'text-xs font-bold',
                        isCurrent ? 'text-link' : 'text-ink-muted/80'
                      )}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cx(
                      'line-clamp-2 leading-snug',
                      isCurrent ? 'font-bold text-ink' : 'font-semibold text-ink/85'
                    )}
                    title={item.formula}
                  >
                    {item.formula.length > 54 && item.shortMeaning
                      ? item.shortMeaning
                      : item.formula}
                  </span>
                  {item.shortMeaning && (
                    <small
                      className={cx(
                        'mt-0.5 line-clamp-2 block text-xs leading-snug',
                        isCurrent ? 'text-accent-ink/80' : 'text-ink-muted'
                      )}
                    >
                      {item.formula.length > 54 ? item.formula : item.shortMeaning}
                    </small>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    );
  }
  return (
    <div
      data-grammar-study
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 [overflow-anchor:none]"
    >
      <div style={{ minHeight: loadingRemote ? headerSize.minHeight : undefined }}>
        <header ref={headerSize.ref} className="grid min-w-0 gap-2">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <nav
              aria-label={label('Điều hướng phân cấp', 'Breadcrumb')}
              className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-ink-muted"
            >
              <Link href="/" className="text-link underline underline-offset-4">
                {label('Trang chủ', 'Home')}
              </Link>
              <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
              <Link href="/ngu-phap/sach/" className="text-link underline underline-offset-4">
                {label('Bộ ngữ pháp', 'Grammar collection')}
              </Link>
              {bookHref && bookTitle && (
                <>
                  <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
                  <Link href={bookHref} className="text-link underline underline-offset-4">
                    {bookTitle}
                  </Link>
                </>
              )}
              <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
              <button
                type="button"
                onClick={onBack}
                className="min-w-0 max-w-full cursor-pointer border-0 bg-transparent p-0 text-start font-inherit text-sm text-link underline underline-offset-4"
              >
                {compact ? label('Các mẫu câu', 'Patterns') : lessonTitle}
              </button>
            </nav>
          </div>
          <h1
            ref={heading}
            tabIndex={-1}
            className="flex items-center gap-2.5 m-0 min-h-[2.25rem] text-page font-bold leading-snug tracking-[-0.015em] outline-none [overflow-wrap:anywhere]"
          >
            <GrammarIcon />
            <span className="min-w-0 [overflow-wrap:anywhere]">{headline}</span>
          </h1>
        </header>
      </div>
      {learnedCount === patterns.length && patterns.length > 0 && (
        <LessonMasteryBanner
          key={lessonSlug}
          learned={learnedCount}
          total={patterns.length}
          celebration={masteryEpoch}
          nextHref={nextLessonHref}
          en={en}
        />
      )}
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-5 @[56rem]:grid-cols-[15rem_minmax(0,1fr)] @[64rem]:grid-cols-[16.5rem_minmax(0,1fr)]">
        <aside
          className="hidden min-w-0 rounded-card border border-edge/20 bg-surface/90 p-3.5 shadow-[2px_2px_0_color-mix(in_srgb,var(--app-edge)_14%,transparent)] @[56rem]:sticky @[56rem]:top-[calc(var(--topbar-height)+1rem)] @[56rem]:block"
          aria-label={label('Các mẫu trong bài', 'Patterns in this lesson')}
        >
          <div className="mb-3 grid gap-2 px-1">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="m-0 text-sm font-bold text-ink">
                {label('Lộ trình bài học', 'Lesson outline')}
              </h2>
              <span className="text-xs font-bold tabular-nums text-link">{lessonPercent}%</span>
            </div>
            <ProgressBar
              value={lessonPercent}
              max={100}
              aria-label={label('Tiến độ bài học', 'Lesson progress')}
            />
            <p className="m-0 text-xs text-ink-muted tabular-nums">
              {label(
                `Đã nắm ${learnedCount}/${patterns.length} mẫu`,
                `Mastered ${learnedCount}/${patterns.length} patterns`
              )}
            </p>
          </div>
          {patternList()}
          {onBoss && (
            <div className="mt-3 border-t border-dashed border-edge/20 pt-3">
              <button
                type="button"
                onClick={onBoss}
                className="grammar-boss-cta flex w-full cursor-pointer items-center gap-2.5 rounded-control border-2 px-3 py-2.5 text-start"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface/80 text-[#7a520c] dark:text-[#f2d789]">
                  <Trophy size={16} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold leading-tight">
                    {label('Tổng ôn trộn mẫu', 'Lesson Boss Quiz')}
                  </span>
                  <small className="mt-0.5 block text-[0.72rem] leading-tight opacity-80">
                    {bossLabel ||
                      label(
                        `Trộn ${patterns.length} mẫu · Tự kiểm tra`,
                        `Mix ${patterns.length} patterns`
                      )}
                  </small>
                </span>
                <ChevronRight size={15} className="shrink-0 opacity-75" aria-hidden="true" />
              </button>
            </div>
          )}
        </aside>
        <section
          className="flex min-w-0 flex-col"
          aria-label={label('Nội dung mẫu ngữ pháp', 'Grammar pattern content')}
        >
          <details className="mb-3 rounded-card border border-edge/25 bg-surface p-3 @[56rem]:hidden">
            <summary className="cursor-pointer text-sm font-semibold">
              {label(
                `Đang học mẫu ${activeIndex + 1}/${patterns.length} · Xem danh sách`,
                `Pattern ${activeIndex + 1}/${patterns.length} · View outline`
              )}
            </summary>
            <div className="mt-3 grid gap-2.5">
              <div className="flex items-center justify-between text-caption">
                <span>
                  {label(
                    `Đã nắm ${learnedCount}/${patterns.length} mẫu`,
                    `Mastered ${learnedCount}/${patterns.length} patterns`
                  )}
                </span>
                <strong className="tabular-nums text-link">{lessonPercent}%</strong>
              </div>
              <ProgressBar
                value={lessonPercent}
                max={100}
                aria-label={label('Tiến độ bài học', 'Lesson progress')}
              />
              {patternList()}
              {onBoss && (
                <button
                  type="button"
                  onClick={onBoss}
                  className="grammar-boss-cta flex w-full cursor-pointer items-center justify-center gap-2 rounded-control border-2 px-3 py-2.5 text-sm font-bold"
                >
                  <Trophy size={15} aria-hidden="true" />
                  {label('Tổng ôn trộn mẫu', 'Lesson Boss Quiz')} {bossLabel}
                </button>
              )}
            </div>
          </details>
          <SegmentedControl
            size="md"
            layout="auto"
            activeIndex={step}
            count={3}
            role="tablist"
            aria-label={label('Các bước học mẫu câu', 'Learning steps')}
            className="mb-3 w-full self-start sm:w-fit"
          >
            {steps.map((title, index) => (
              <button
                key={title}
                ref={el => {
                  tabs.current[index] = el;
                }}
                id={`${id}-tab-${index}`}
                type="button"
                disabled={loadingRemote}
                role="tab"
                aria-selected={step === index}
                aria-controls={`${id}-panel-${index}`}
                tabIndex={step === index ? 0 : -1}
                onClick={() => chooseStep(index)}
                onKeyDown={event => {
                  if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const next =
                    event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? 2
                        : (step + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
                  chooseStep(next);
                  tabs.current[next]?.focus({ preventScroll: true });
                }}
                className={cx(
                  segmentButtonClass,
                  step === index
                    ? 'text-action-ink'
                    : 'text-ink/85 hover:bg-accent/55 hover:text-accent-ink'
                )}
              >
                <span className="hidden tabular-nums sm:inline">{index + 1}.</span>
                {title}
                {index === 0 && record?.ruleRead && (
                  <Check size={13} aria-label={label('Đã đọc', 'Read')} />
                )}
                {index === 1 &&
                  (examplesDone ? (
                    <Check size={13} aria-label={label('Đã xem đủ ví dụ', 'All examples viewed')} />
                  ) : (
                    <span className="text-caption tabular-nums">
                      {examplesViewed.size}/{content.examples.length}
                    </span>
                  ))}
                {index === 2 &&
                  (savedPractice ? (
                    <Check
                      size={13}
                      aria-label={label('Đã hoàn thành luyện tập', 'Practice completed')}
                    />
                  ) : newPractice ? (
                    <span
                      className="rounded-full bg-accent px-1.5 py-0.5 text-caption text-link"
                      title={label(
                        'Đã có bài tập mới — thử sức nhé!',
                        'New practice is available — give it a try!'
                      )}
                    >
                      {label('Mới', 'New')}
                    </span>
                  ) : noPractice ? (
                    <span className="text-caption font-normal text-ink-muted">
                      {label('(Sắp có)', '(Coming soon)')}
                    </span>
                  ) : null)}
              </button>
            ))}
          </SegmentedControl>
          {remoteError && (
            <div className="min-h-80">
              <ApiFeedback error={remote.error} retry={remote.retry} />
            </div>
          )}
          {initialLoading && (
            <PanelSkeleton
              label={label('Đang tải nội dung mẫu…', 'Loading pattern content…')}
              className="min-h-80"
            />
          )}
          {/* Keep drafts mounted. Only the current panel contributes to layout. */}
          <div
            style={{ minHeight: loadingRemote ? panelSize.minHeight : undefined }}
            aria-busy={loadingRemote || undefined}
          >
            {loadingRemote && lastContent && (
              <span className="sr-only" role="status">
                {label('Đang tải mẫu mới…', 'Loading next pattern…')}
              </span>
            )}
            <div
              ref={panelSize.ref}
              className={cx(
                'grid min-w-0 grid-cols-[minmax(0,1fr)] items-start',
                loadingRemote && 'pointer-events-none'
              )}
              hidden={remoteError || initialLoading}
              inert={loadingRemote}
              aria-hidden={loadingRemote || undefined}
            >
              <section
                role="tabpanel"
                id={`${id}-panel-0`}
                aria-labelledby={`${id}-tab-0`}
                className={cx(
                  'col-start-1 row-start-1 min-w-0',
                  step !== 0 && 'hidden pointer-events-none'
                )}
                aria-hidden={step !== 0}
                inert={step !== 0}
              >
                <div className="grid gap-4">
                  <GrammarFormulaBlueprint
                    key={`blueprint:${patternKey}`}
                    formula={pattern.formula}
                    content={content}
                    blueprint={blueprint}
                    en={en}
                    onQuickCheck={() =>
                      readyToTrack && saveProgress({ ruleRead: true, quickCheckDone: true })
                    }
                  />
                  {content.mistake && (
                    <Card padding="md" elevation="flat" className="grid gap-3 border-danger/40">
                      <h3 className="m-0 text-sm font-bold">
                        {label('Chỗ dễ nhầm', 'A common mistake')}
                      </h3>
                      <div
                        className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base"
                        lang="en"
                      >
                        <del className="text-danger">{content.mistake.wrong}</del>
                        <span className="font-semibold text-success">
                          ✓ {content.mistake.right}
                        </span>
                      </div>
                      <p className="m-0 text-learning leading-relaxed text-ink-muted">
                        {content.mistake.reason}
                      </p>
                    </Card>
                  )}
                  {(content.usage || content.tip) && (
                    <GrammarStudyNote
                      onOpen={() => readyToTrack && saveProgress({ ruleRead: true })}
                      key={patternKey}
                      usage={content.usage}
                      tip={content.tip}
                      en={en}
                    />
                  )}
                </div>
              </section>
              <section
                role="tabpanel"
                id={`${id}-panel-1`}
                aria-labelledby={`${id}-tab-1`}
                className={cx(
                  'col-start-1 row-start-1 min-w-0',
                  step !== 1 && 'hidden pointer-events-none'
                )}
                aria-hidden={step !== 1}
                inert={step !== 1}
              >
                <div className="grid gap-4">
                  <Card padding="lg" elevation="signature" className="grid content-start gap-5">
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <p className="m-0 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-link">
                          <BookOpen size={16} aria-hidden="true" />
                          {label('Ví dụ minh họa', 'Examples in context')}
                        </p>
                        {content.examples.length > 1 && (
                          <span
                            className={cx(
                              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums',
                              examplesDone
                                ? 'border-success/35 bg-success/10 text-success'
                                : 'border-edge/20 bg-surface-muted text-ink-muted'
                            )}
                          >
                            {examplesDone && (
                              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                            )}
                            {examplesDone
                              ? label(
                                  `Đã xem đủ ${content.examples.length}/${content.examples.length}`,
                                  `Viewed all ${content.examples.length}/${content.examples.length}`
                                )
                              : label(
                                  `Đã xem ${examplesViewed.size}/${content.examples.length}`,
                                  `Viewed ${examplesViewed.size}/${content.examples.length}`
                                )}
                          </span>
                        )}
                      </div>
                      <h2 className="m-0 text-section font-bold">
                        {label('Đọc và nghe ví dụ', 'Read and listen to examples')}
                      </h2>
                    </div>
                    {example ? (
                      <div className="overflow-hidden rounded-control border border-edge/20 bg-paper/90">
                        <div
                          key={patternKey}
                          className="book-grid-paper [--book-grid-line:color-mix(in_srgb,var(--app-ink)_4.5%,transparent)] grid gap-3 p-5 sm:p-6"
                        >
                          <span className="inline-flex w-fit items-center rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink-muted tabular-nums shadow-[0_1px_0_color-mix(in_srgb,var(--app-edge)_15%,transparent)]">
                            {label(
                              `Ví dụ ${exampleIndex + 1}/${content.examples.length}`,
                              `Example ${exampleIndex + 1}/${content.examples.length}`
                            )}
                          </span>
                          <GrammarExamplePanel
                            example={example}
                            formula={pattern.formula}
                            en={en}
                            spans={
                              blueprint?.exampleHighlights[
                                content.exampleKeys?.[exampleIndex] ?? ''
                              ]
                            }
                            onPlay={() =>
                              readyToTrack &&
                              step === 1 &&
                              saveProgress({ viewedExamples: [exampleIndex] })
                            }
                          />
                        </div>
                        {content.examples.length > 1 && (
                          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-edge/15 bg-surface/75 px-3 py-2.5 sm:px-4">
                            <nav
                              aria-label={label('Chọn ví dụ', 'Choose example')}
                              className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-1.5"
                            >
                              {content.examples.map((_, i) => {
                                const active = i === exampleIndex;
                                const viewed = examplesViewed.has(i);
                                return (
                                  <button
                                    key={i}
                                    type="button"
                                    aria-label={label(
                                      `Ví dụ ${i + 1}${viewed ? ' · Đã xem' : ''}`,
                                      `Example ${i + 1}${viewed ? ' · Viewed' : ''}`
                                    )}
                                    aria-current={active ? 'step' : undefined}
                                    data-viewed={viewed && !active ? 'true' : undefined}
                                    onClick={() => goToExample(i)}
                                    className={cx(
                                      'grammar-example-step relative inline-grid min-h-[var(--ctrl-h-sm)] min-w-[var(--ctrl-h-sm)] cursor-pointer place-items-center rounded-control px-2 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link',
                                      active
                                        ? 'border-2 border-edge bg-action font-bold text-action-ink shadow-[2px_2px_0_var(--nh-shadow-color)]'
                                        : viewed
                                          ? 'border border-link/40 bg-surface font-semibold text-link hover:border-link hover:bg-accent/45'
                                          : 'border border-dashed border-edge/40 bg-transparent font-medium text-ink-muted hover:border-link/60 hover:bg-surface hover:text-ink'
                                    )}
                                  >
                                    <span>{i + 1}</span>
                                    {viewed && !active && (
                                      <span
                                        aria-hidden="true"
                                        className="absolute top-1 right-1 size-1.5 rounded-full bg-success"
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </nav>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-control bg-accent/35 p-4 text-sm text-ink-muted">
                        {label('Chưa có ví dụ cho mẫu này.', 'No examples for this pattern yet.')}
                      </div>
                    )}
                    {content.examples.length > 0 &&
                      examplesDone &&
                      (!noPractice || activeIndex < patterns.length - 1) && (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {!noPractice && !savedPractice ? (
                            <Button size="xs" variant="primary" onClick={() => chooseStep(2)}>
                              {label('Sang luyện tập', 'Start practice')}
                              <ChevronRight size={15} aria-hidden="true" />
                            </Button>
                          ) : (
                            <Button size="xs" variant="primary" onClick={continuePattern}>
                              {hasNextPattern
                                ? label('Mẫu tiếp theo', 'Next pattern')
                                : label('Về danh sách mẫu', 'Back to patterns')}
                              <ChevronRight size={15} aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      )}
                  </Card>
                </div>
              </section>
              <section
                role="tabpanel"
                id={`${id}-panel-2`}
                aria-labelledby={`${id}-tab-2`}
                className={cx(
                  'col-start-1 row-start-1 min-w-0',
                  step !== 2 && 'hidden pointer-events-none'
                )}
                aria-hidden={step !== 2}
                inert={step !== 2}
              >
                {!initialLoading ? (
                  <GrammarPracticeModes
                    recoverLegacyRound={recoverLegacyRound}
                    savedPractice={savedPractice}
                    onContinue={continuePattern}
                    contentReady={readyToTrack}
                    emptyState={noPracticeContent}
                    active={step === 2 && readyToTrack}
                    onPracticeAvailability={practiceAvailability}
                    onPracticeProgress={practiceProgress}
                    completedModes={record?.completedModes}
                    onModeCompleted={mode =>
                      readyToTrack && saveProgress({ completedModes: [mode] })
                    }
                    patternId={pattern.apiId}
                    key={remote.data ? patternKey : 'pending-pattern'}
                    content={content}
                    learned={learned}
                    hasNextPattern={activeIndex < patterns.length - 1}
                    onLearned={() =>
                      learned ? true : onMarkLearned ? onMarkLearned() : onToggleLearned()
                    }
                  />
                ) : (
                  <div className="min-h-[17.5rem]">
                    <ApiFeedback error={remote.error} retry={remote.retry} />
                  </div>
                )}
              </section>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
