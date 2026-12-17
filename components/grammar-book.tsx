'use client';
import { usePremiumPrompt } from './premium-prompt';
import { PremiumMark } from './premium-mark';

import { useContentAccess } from './use-content-access';
import { GrammarIcon } from './ui/page-icons';
import { useProgress } from './progress-provider';
import { loadBossStatus, type BossStatus } from '../lib/grammar-studio-api';
function fetchStatus(key: string, signal: AbortSignal) {
  return loadBossStatus(JSON.parse(key)[0], signal);
}
import { BookOpen, Check, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { readLastTopic, rememberLastTopic } from '../lib/last-viewed-card';
import { cx } from '../lib/ui-variants';
import {
  grammarBookPath,
  grammarLessonPath,
  grammarProgressId,
  loadGrammarLearning,
  toGrammarPattern,
  type GrammarBookDto,
  type GrammarLessonDto,
  type GrammarPatternDto,
} from '../lib/grammar-api';
import { GrammarLessonView } from './grammar-lesson';
import {
  computeBookProgress,
  computeLessonProgress,
  emptyGrammarProgress,
  grammarProgressEvent,
  readGrammarProgressV2,
} from '../lib/grammar-progress';
import { useGrammarResource } from './use-grammar-resource';
import { ApiFeedback } from './api-feedback';
import { StableContent } from './ui/stable-content';
import type { GrammarLearningContent } from '../lib/grammar-learning';
import { usePreferences } from './preferences-provider';
import { CatalogSkeleton, StudySkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { EmptyState } from './ui/empty-state';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';

export function GrammarBook({ level }: { level: { slug: string; label: string } }) {
  const { preferences } = usePreferences();
  const search = useSearchParams();
  const promptPremium = usePremiumPrompt();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);
  const bookSlug = search.get('book') || (level.slug === 'c1-c2' ? 'c1' : level.slug);
  const { user, ready } = useProgress();
  const access = useContentAccess(user?.id);
  const owner = user?.id ?? 'guest';
  const [epoch, refresh] = useState(0);
  const status = useGrammarResource<BossStatus>(
    ready && user ? JSON.stringify([bookSlug, owner, epoch]) : null,
    fetchStatus,
    false
  );
  const checked = () => {
    if (user) refresh(x => x + 1);
  };
  const books = useGrammarResource<GrammarBookDto[]>('/books');
  const book = books.data?.find(item => item.slug === bookSlug);
  const lessons = useGrammarResource<GrammarLessonDto[]>(
    book ? `${grammarBookPath(book.slug)}/lessons` : null
  );
  // Old FE bookmarks omitted the level prefix. Resolve only inside this book.
  const queryLesson = search.get('lesson');
  const selectedIndex =
    lessons.data?.findIndex(
      item => item.slug === queryLesson || item.slug === `${book?.slug}-${queryLesson}`
    ) ?? -1;
  const selected = selectedIndex >= 0 ? lessons.data?.[selectedIndex] : undefined;
  const patterns = useGrammarResource<GrammarPatternDto[]>(
    book && selected ? `${grammarLessonPath(book.slug, selected.slug)}/patterns` : null
  );
  const [lastViewed, setLastViewed] = useState<{ book: string; lesson: string | null } | null>(
    null
  );
  const highlightedCardRef = useRef<HTMLLIElement | null>(null);
  const lastViewedScope = `/ngu-phap/${level.slug}/${encodeURIComponent(bookSlug)}/`;
  const lastLessonId = lastViewed?.book === bookSlug ? lastViewed.lesson : null;
  useEffect(() => {
    if (selected) {
      rememberLastTopic(lastViewedScope, selected.id);
      return;
    }
    const sync = () => setLastViewed({ book: bookSlug, lesson: readLastTopic(lastViewedScope) });
    sync();
    window.addEventListener('pageshow', sync);
    return () => window.removeEventListener('pageshow', sync);
  }, [selected?.id, bookSlug, lastViewedScope]);
  useEffect(() => {
    if (queryLesson || !lastLessonId || !lessons.data?.some(item => item.id === lastLessonId))
      return;
    const frame = window.requestAnimationFrame(() => {
      const target = highlightedCardRef.current;
      if (!target) return;
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [queryLesson, lastLessonId, lessons.data, bookSlug]);
  const [progress, setProgress] = useState(emptyGrammarProgress);
  useEffect(() => {
    const sync = () => setProgress(readGrammarProgressV2());
    sync();
    window.addEventListener(grammarProgressEvent, sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener(grammarProgressEvent, sync);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
    };
  }, [selected?.id, bookSlug]);
  const bookProgress = computeBookProgress(progress, bookSlug, lessons.data ?? []);
  function stamp(id: string) {
    const local = ready && !user ? progress.boss?.[grammarProgressId(bookSlug, id)] : undefined;
    const account = user ? status.data?.lessons[id] : undefined;
    const percent = local
      ? Math.round((local.correct * 100) / local.total)
      : account?.passed
        ? account.bestPercent
        : undefined;
    const weak = account?.weakPatternCount;
    return [
      percent != null ? '♛ ' + label('Đã vượt', 'Passed') + ' · ' + percent + '%' : '',
      weak ? label('Còn ' + weak + ' mẫu cần củng cố', weak + ' weak patterns') : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const learned = bookProgress.masteredCount;
  const bookPercentLabel =
    bookProgress.started && bookProgress.rawPercent < 1 ? '<1%' : `${bookProgress.percent}%`;
  const reviewPattern = search.get('reviewPattern');
  const number = search.has('pattern')
    ? Number(search.get('pattern'))
    : reviewPattern && patterns.data
      ? patterns.data.findIndex(p => p.id === reviewPattern) + 1
      : 0;
  const patternQuery = search.get('pattern') || reviewPattern;
  const studying = Boolean(queryLesson && patternQuery);
  const requestedPattern =
    studying && patterns.data && Number.isInteger(number) && number > 0
      ? patterns.data[number - 1]
      : undefined;
  const requestedContent = useGrammarResource<GrammarLearningContent>(
    book && selected && requestedPattern
      ? `${grammarLessonPath(book.slug, selected.slug)}/patterns/${encodeURIComponent(requestedPattern.slug)}`
      : null,
    loadGrammarLearning
  );
  const pending =
    (!books.data && !books.error) ||
    (!!book && !lessons.data && !lessons.error) ||
    (!!selected && !patterns.data && !patterns.error) ||
    (!!requestedPattern && !requestedContent.data && !requestedContent.error);
  const lessonTitle = (item: GrammarLessonDto) =>
    (en ? item.titleEn || item.titleVi : item.titleVi || item.titleEn) || item.slug;
  const preview = (item: GrammarLessonDto) => ({
    locked: access.locked(item.id),
    slug: item.slug,
    position: item.position,
    title: lessonTitle(item),
    category: item.topicVi ?? '',
    summary: '',
    patternCount: item.patternCount,
  });
  const href = (lesson?: string, pattern?: number) =>
    `/ngu-phap/${level.slug}/?book=${encodeURIComponent(bookSlug)}${lesson ? `&lesson=${encodeURIComponent(lesson)}` : ''}${pattern ? `&pattern=${pattern}` : ''}`;
  return (
    <PageContainer
      as="section"
      data-page="catalog"
      className="@container py-[clamp(0.8rem,3vw,2.25rem)]"
    >
      <StableContent
        key={`${bookSlug}:${studying ? 'study' : queryLesson ? 'lesson' : 'catalog'}`}
        pending={pending}
        label={label('Đang chuyển bài…', 'Loading lesson…')}
      >
        {!studying && (
          <header className="mb-6">
            <nav
              aria-label={label('Điều hướng phân cấp', 'Breadcrumb')}
              className="mb-3 flex flex-wrap items-center gap-1.5 text-sm text-ink-muted"
            >
              <Link className="text-link underline underline-offset-4" href="/">
                {label('Trang chủ', 'Home')}
              </Link>
              <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
              <Link className="text-link underline underline-offset-4" href="/ngu-phap/sach/">
                {label('Bộ ngữ pháp', 'Grammar collection')}
              </Link>
              <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
              {selected ? (
                <>
                  <Link className="text-link underline underline-offset-4" href={href()}>
                    {book?.title ?? label(`Ngữ pháp ${level.label}`, `${level.label} grammar`)}
                  </Link>
                  <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
                  <span aria-current="page" className="font-medium text-ink">
                    {lessonTitle(selected)}
                  </span>
                </>
              ) : (
                <span aria-current="page" className="font-medium text-ink">
                  {book?.title ?? label(`Ngữ pháp ${level.label}`, `${level.label} grammar`)}
                </span>
              )}
            </nav>
            <h1 className="m-0 flex items-start gap-3 text-[clamp(1.7rem,3.5vw,2.5rem)] font-bold leading-tight">
              <GrammarIcon />
              <span>
                {selected
                  ? lessonTitle(selected)
                  : (book?.title ?? label(`Ngữ pháp ${level.label}`, `${level.label} grammar`))}
              </span>
            </h1>
            <p className="mb-0 mt-3 min-h-5 text-sm text-ink-muted">
              {selected ? selected.topicVi : book?.description}
            </p>
          </header>
        )}
        {!books.data ? (
          <ApiFeedback
            error={books.error}
            retry={books.retry}
            loading={
              queryLesson ? (
                <StudySkeleton grammar header={studying} />
              ) : (
                <CatalogSkeleton grammar header={false} />
              )
            }
          />
        ) : !book ? (
          <EmptyState
            title={label(
              'Chưa có sách ngữ pháp cho cấp độ này',
              'No grammar book for this level yet'
            )}
          />
        ) : !lessons.data ? (
          <ApiFeedback
            error={lessons.error}
            retry={lessons.retry}
            loading={
              queryLesson ? (
                <StudySkeleton grammar header={studying} />
              ) : (
                <CatalogSkeleton grammar header={false} count={book.lessonCount} />
              )
            }
          />
        ) : queryLesson && !selected ? (
          <EmptyState
            title={label('Không tìm thấy bài học trong sách này', 'Lesson not found in this book')}
          />
        ) : selected ? (
          !patterns.data ? (
            <ApiFeedback
              error={patterns.error}
              retry={patterns.retry}
              loading={<StudySkeleton grammar header={studying} />}
            />
          ) : patternQuery &&
            !(Number.isInteger(number) && number > 0 && number <= patterns.data.length) ? (
            <EmptyState title={label('Không tìm thấy mẫu ngữ pháp', 'Grammar pattern not found')} />
          ) : !patterns.data.length ? (
            <EmptyState
              title={label('Bài học chưa có mẫu ngữ pháp', 'No patterns in this lesson yet')}
            />
          ) : requestedContent.error ? (
            <ApiFeedback error={requestedContent.error} retry={requestedContent.retry} />
          ) : (
            <GrammarLessonView
              key={owner + selected.id + ready}
              signed={Boolean(user)}
              bossLabel={stamp(selected.id)}
              onChecked={checked}
              lessonId={selected.id}
              levelSlug={level.slug}
              lesson={preview(selected)}
              lessonNumber={selected.position}
              progressId={grammarProgressId(bookSlug, selected.id)}
              bookSlug={bookSlug}
              patternNumber={number}
              bookTitle={book.title}
              bookHref={href()}
              patterns={patterns.data.map(item => toGrammarPattern(item, bookSlug, selected.slug))}
              prevLesson={selectedIndex > 0 ? preview(lessons.data[selectedIndex - 1]) : undefined}
              nextLesson={
                selectedIndex < lessons.data.length - 1
                  ? preview(lessons.data[selectedIndex + 1])
                  : undefined
              }
            />
          )
        ) : !lessons.data.length ? (
          <EmptyState title={label('Sách chưa có bài học', 'No lessons yet')} />
        ) : (
          <>
            <Card padding="lg" className="mb-5 grid gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">
                  {label('Tiến độ cuốn sách', 'Book progress')}
                </h2>
                <span className="text-sm text-ink-muted">
                  {label('Đã nắm', 'Mastered')} {learned}/{bookProgress.totalPatterns}{' '}
                  {label('mẫu', 'patterns')} · {bookPercentLabel}
                </span>
              </div>
              <ProgressBar
                value={bookProgress.percent}
                max={100}
                aria-label={label('Tiến độ cuốn sách', 'Book progress')}
              />
              <p className="m-0 text-xs text-ink-muted">
                {label('Tiến độ lưu trên trình duyệt này.', 'Progress is saved in this browser.')}
              </p>
            </Card>
            {status.error && (
              <button className="mb-3 text-link underline" onClick={status.retry}>
                {label('Tải lại tiến độ bài học', 'Retry lesson progress')}
              </button>
            )}
            <ol className="m-0 grid list-none gap-4 p-0 @[42rem]:grid-cols-2">
              {lessons.data.map(item => {
                const isLastViewed = lastLessonId === item.id;
                const lessonProgress = computeLessonProgress(
                  progress.lessons[grammarProgressId(bookSlug, item.id)],
                  item.patternCount
                );
                const learnedCount = lessonProgress.masteredCount,
                  percent = lessonProgress.percent;
                const complete = item.patternCount > 0 && learnedCount === item.patternCount;
                return (
                  <li
                    key={item.id}
                    ref={isLastViewed ? highlightedCardRef : undefined}
                    className="notebook-card-hit scroll-mt-24 scroll-mb-8"
                  >
                    <Link
                      href={
                        access.locked(item.id)
                          ? '/nang-cap/?from=grammar'
                          : href(item.slug, item.patternCount > 0 ? 1 : undefined)
                      }
                      aria-haspopup={access.locked(item.id) ? 'dialog' : undefined}
                      onClick={
                        access.locked(item.id)
                          ? event =>
                              promptPremium('grammar', lessonTitle(item), event, {
                                contentId: item.id,
                              })
                          : () => rememberLastTopic(lastViewedScope, item.id)
                      }
                      data-last-viewed={isLastViewed ? 'true' : undefined}
                      className={cx(
                        'notebook-card sketch-surface group grid h-full grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-4 rounded-control border-2 p-4 text-ink no-underline sm:p-5',
                        isLastViewed
                          ? 'border-action bg-[color-mix(in_srgb,var(--app-accent)_26%,var(--app-surface))] shadow-[3px_3px_0_var(--app-action)] ring-2 ring-action/25 dark:border-action dark:ring-action/35'
                          : 'border-edge bg-surface shadow-card dark:border-edge/85'
                      )}
                    >
                      <span
                        className={cx(
                          'grid size-10 place-items-center rounded-control text-lg font-bold',
                          isLastViewed ? 'bg-action text-action-ink' : 'bg-ink text-surface'
                        )}
                      >
                        {item.position}
                      </span>
                      <div className="flex h-full min-w-0 flex-col gap-2">
                        <h2
                          className={cx(
                            'm-0 text-[1.05rem] font-bold leading-snug notebook-card-heading',
                            isLastViewed && 'text-link'
                          )}
                        >
                          <span className="notebook-card-mark">{lessonTitle(item)}</span>
                        </h2>
                        {item.topicVi && (
                          <p className="m-0 text-sm text-ink-muted">{item.topicVi}</p>
                        )}
                        <p className="m-0 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                          <BookOpen size={14} />
                          {item.patternCount} {label('mẫu ngữ pháp', 'grammar patterns')}
                          {access.locked(item.id) && <PremiumMark />}
                        </p>
                        {stamp(item.id) && (
                          <span className="text-xs font-semibold text-success">
                            {stamp(item.id)}
                          </span>
                        )}
                        <div className="mt-auto grid gap-2 pt-2">
                          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                            <span
                              className={cx(
                                'inline-flex items-center gap-1',
                                complete ? 'font-semibold text-success' : 'text-ink-muted'
                              )}
                            >
                              {complete && <Check size={13} aria-hidden="true" />}
                              {complete
                                ? label(
                                    `Hoàn thành · ${learnedCount}/${item.patternCount} mẫu`,
                                    `Completed · ${learnedCount}/${item.patternCount} patterns`
                                  )
                                : item.patternCount > 0
                                  ? percent > 0
                                    ? label(
                                        `Đang học · ${learnedCount}/${item.patternCount} mẫu vững`,
                                        `In progress · ${learnedCount}/${item.patternCount} mastered`
                                      )
                                    : label(
                                        `Chưa bắt đầu · 0/${item.patternCount} mẫu`,
                                        `Not started · 0/${item.patternCount} patterns`
                                      )
                                  : label('Chưa có mẫu', 'No patterns yet')}
                            </span>
                            <span
                              className={cx(
                                'font-semibold',
                                complete ? 'text-success' : 'text-ink-muted'
                              )}
                            >
                              {percent}%
                            </span>
                          </div>
                          <ProgressBar
                            value={percent}
                            max={100}
                            aria-label={label(
                              `Tiến độ bài ${lessonTitle(item)}`,
                              `Progress for ${lessonTitle(item)}`
                            )}
                            className="app-progress-compact"
                          />
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </StableContent>
    </PageContainer>
  );
}
