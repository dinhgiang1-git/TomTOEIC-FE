'use client';

import { useEffect } from 'react';
import {
  computeVocabularyBookProgress,
  bookProgressPresentation,
  type BookProgressDisplay,
} from '../lib/book-progress';
import { vocabularyProgressChangedEvent } from '../lib/vocabulary-progress-events';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';
import {
  bookRoute,
  type ApiCollection,
  type ApiBook,
  type BookProgress,
} from '../lib/vocabulary-api';
import { StudyBookGrid } from './study-book-grid';
import { UiText } from './ui-text';
import { useApiResource } from './use-api-resource';
import { ShelfSkeleton } from './ui/loading-skeleton';
import { ApiFeedback } from './api-feedback';

const shelfHeadingClass =
  'm-0 mb-[0.85rem] flex items-center gap-[clamp(0.5rem,1.5vw,0.85rem)] text-[1.05rem] font-bold leading-[1.25] text-link shelf-heading';
const shelfPillClass =
  'rounded-[0.45rem] border border-[color-mix(in_srgb,var(--app-link)_27%,transparent)] bg-[color-mix(in_srgb,var(--app-action)_13%,var(--app-surface))] px-[0.6rem] py-1';

export function VocabularyShelf({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  const { data, error, retry } = useApiResource<ApiCollection[]>('/collections');
  const { user, ready } = useProgress();
  const { ui } = usePreferences();
  const totals = useApiResource<BookProgress[]>(
    user ? '/me/books/progress' : null,
    true,
    user?.id ?? ''
  );
  useEffect(() => {
    if (!user || !ready) return;
    let active = true,
      queued = false;
    const refresh = () => {
      if (queued || document.visibilityState === 'hidden') return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (active) totals.retry();
      });
    };
    window.addEventListener(vocabularyProgressChangedEvent, refresh);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.removeEventListener(vocabularyProgressChangedEvent, refresh);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [user?.id, ready, totals.retry]);
  function bookProgress(book: ApiBook): BookProgressDisplay | undefined {
    if (book.wordCount <= 0) return;
    if (!ready || (user && totals.loading)) return { percent: 0, loading: true };
    if (!user || totals.error || !Array.isArray(totals.data)) return;
    const source = totals.data.find(
      item => item && item.bookId === book.id && item.bookSlug === book.slug
    );
    const display = computeVocabularyBookProgress(book, source);
    if (!display || !source) return;
    const view = bookProgressPresentation(display)!;
    display.unitShort = ui('wordShort');
    return {
      ...display,
      detailLabel: `${ui('bookProgress')} ${view.state === 'complete' ? '100%' : display.started && display.percent > 0 && display.percent < 1 ? '<1%' : view.label} · ${ui('bookProgressDetail', { known: source.knownCount, total: source.wordCount, done: source.completedTopicCount, topics: source.topicCount })}${source.flaggedCount > 0 ? ` · ${ui('bookStarred', { count: source.flaggedCount })}` : ''}`,
    };
  }
  if (!data)
    return <ApiFeedback error={error} retry={retry} loading={<ShelfSkeleton groups={2} />} />;
  return (
    <>
      {data.map(collection => {
        const name = collection.code.toUpperCase();
        const displays = collection.books.map(bookProgress);
        const id = `bo-${collection.code.toLowerCase()}`;
        return (
          <section
            className="@container scroll-mt-[calc(var(--topbar-height)+0.75rem)] [&+&]:mt-[clamp(1.4rem,2.5vw,2rem)]"
            key={collection.id}
            id={id}
            aria-labelledby={`${id}-title`}
          >
            <Heading className={shelfHeadingClass} id={`${id}-title`}>
              <span className={shelfPillClass}>
                <UiText id="series" values={{ name }} />
              </span>
              <span className="shelf-dash" aria-hidden="true" />
            </Heading>
            <StudyBookGrid
              variant={name === 'IELTS' ? 'ielts' : 'toeic'}
              books={collection.books.map((book, index) => {
                const levelSlug = book.level
                  .trim()
                  .toLowerCase()
                  .replace(/^c1(?:[–-]c2)?$/, 'c1-c2')
                  .replace('–', '-');
                const levelLabel = levelSlug === 'c1-c2' ? 'C1–C2' : book.level;
                return {
                  href: `/tu-vung/${bookRoute(book.slug)}/`,
                  progress: displays[index],
                  level: { slug: levelSlug, label: levelLabel },
                  title: <UiText id="vocabularyBook" values={{ name: `${name} ${levelLabel}` }} />,
                  summary:
                    displays[index]?.started && !displays[index]?.loading ? (
                      <>
                        <strong className={displays[index]?.completed ? 'text-success' : ''}>
                          {ui(
                            displays[index]?.completed ? 'bookCompleteSummary' : 'bookKnownSummary',
                            {
                              known: displays[index]?.knownCount ?? 0,
                              total: book.wordCount,
                            }
                          )}
                        </strong>
                        <span className="book-summary-extra">
                          {(displays[index]?.completedTopicCount ?? 0) > 0 &&
                            `${displays[index]?.completedTopicCount}/`}
                          <UiText
                            id={book.topicCount === 1 ? 'topicCountOne' : 'topicCount'}
                            values={{ count: book.topicCount }}
                          />
                        </span>
                      </>
                    ) : (
                      <>
                        <UiText
                          id={book.topicCount === 1 ? 'topicCountOne' : 'topicCount'}
                          values={{ count: book.topicCount }}
                        />
                        {' · '}
                        <UiText
                          id={book.wordCount === 1 ? 'wordCountOne' : 'wordCount'}
                          values={{ count: book.wordCount }}
                        />
                      </>
                    ),
                };
              })}
            />
          </section>
        );
      })}
    </>
  );
}
