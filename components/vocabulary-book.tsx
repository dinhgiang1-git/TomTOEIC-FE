'use client';

import { useContentAccess } from './use-content-access';
import { CardsIcon } from './ui/page-icons';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { parseDistractorPool, type DistractorWord } from '../lib/distractor-engine';
import { type Topic } from '../lib/content';
import {
  vocabularyRequest,
  allWords,
  apiBookSlug,
  bookRoute,
  unitHref,
  type ApiBook,
  type ApiUnit,
  type UnitProgress,
} from '../lib/vocabulary-api';
import { BookTopicGrid, rememberLastTopic } from './book-topic-grid';
import { ApiFeedback } from './api-feedback';
import { useApiResource } from './use-api-resource';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { TopicStudy } from './topic-study';
import { EmptyState } from './ui/empty-state';
import { CatalogSkeleton, StudySkeleton } from './ui/loading-skeleton';
import { PageContainer } from './ui/page-container';
import { vocabularyProgressChangedEvent } from '../lib/vocabulary-progress-events';
import { UiPageTitle, UiText } from './ui-text';

export function VocabularyBook({ route, unitSlug }: { route: string; unitSlug?: string }) {
  const search = useSearchParams();
  const slug = apiBookSlug(route);
  const unit = unitSlug ?? search.get('unit');
  const book = useApiResource<ApiBook>(`/books/${encodeURIComponent(slug)}`);
  const units = useApiResource<ApiUnit[]>(`/books/${encodeURIComponent(slug)}/units`);
  const { user } = useProgress();
  const access = useContentAccess(user?.id);
  const progress = useApiResource<UnitProgress[]>(
    user ? `/me/books/${encodeURIComponent(slug)}/progress` : null,
    true,
    user?.id
  );
  const previousUnit = useRef(unit);
  useEffect(() => {
    if (previousUnit.current !== unit && !unit && user) progress.retry();
    previousUnit.current = unit;
  }, [unit, user?.id, progress.retry]);
  useEffect(() => {
    if (unit || !user) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') progress.retry();
    };
    window.addEventListener(vocabularyProgressChangedEvent, refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener(vocabularyProgressChangedEvent, refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [unit, user?.id, progress.retry]);
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  if (!book.data || !units.data)
    return (
      <PageContainer className="@container min-h-[70dvh] py-[clamp(0.8rem,3vw,2.25rem)]">
        <ApiFeedback
          error={book.error ?? units.error}
          retry={() => {
            book.retry();
            units.retry();
          }}
          loading={unit ? <StudySkeleton /> : <CatalogSkeleton count={book.data?.topicCount} />}
        />
      </PageContainer>
    );
  const selected = unit ? units.data.find(item => item.slug === unit) : undefined;
  if (unit && selected) return <ApiTopic key={selected.id} book={book.data} unit={selected} />;
  const levelLabel = /^c1(?:[–-]c2)?$/i.test(book.data.level.trim()) ? 'C1–C2' : book.data.level;
  const bookName = { name: `${book.data.collection.toUpperCase()} ${levelLabel}` };
  return (
    <PageContainer
      as="section"
      data-page="catalog"
      className="@container py-[clamp(0.8rem,3vw,2.25rem)]"
      aria-labelledby="book-heading"
    >
      <UiPageTitle id="vocabularyBook" values={bookName} />
      <header className="mb-6">
        <nav
          aria-label={en ? 'Breadcrumb' : 'Điều hướng phân cấp'}
          className="mb-3 flex flex-wrap items-center gap-1.5 text-sm text-ink-muted"
        >
          <Link className="text-link underline underline-offset-4" href="/">
            <UiText id="backHome" />
          </Link>
          <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
          <Link className="text-link underline underline-offset-4" href="/so-tay-tu-vung/bo-tu/">
            <UiText id="vocabularySetsTitle" />
          </Link>
          <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
          <span aria-current="page" className="font-medium text-ink">
            <UiText id="vocabularyBook" values={bookName} />
          </span>
        </nav>
        <h1
          id="book-heading"
          className="m-0 flex items-start gap-3 text-[clamp(1.7rem,3.5vw,2.5rem)] font-bold leading-tight"
        >
          <CardsIcon />
          <span>
            <UiText id="vocabularyBook" values={bookName} />
          </span>
        </h1>
        <p className="mb-0 mt-3 text-sm text-ink-muted">
          <UiText id="chooseTopic" />
          {' · '}
          <UiText id="topicCount" values={{ count: book.data.topicCount }} />
          {' · '}
          <UiText id="wordCount" values={{ count: book.data.wordCount }} />
        </p>
      </header>
      {unit && !selected && (
        <p role="alert">
          {en
            ? 'This topic could not be found in this book.'
            : 'Không tìm thấy chủ đề trong sách này.'}
        </p>
      )}
      {progress.error && <ApiFeedback error={progress.error} retry={progress.retry} />}
      {!units.data.length ? (
        <EmptyState
          title={en ? 'No topics yet' : 'Chưa có chủ đề'}
          description={
            en ? 'Content is being prepared for this book.' : 'Nội dung sách đang được chuẩn bị.'
          }
        />
      ) : (
        <BookTopicGrid
          bookHref={`/tu-vung/${bookRoute(book.data.slug)}/`}
          items={units.data.map(item => ({
            route: item.slug,
            slug: item.id,
            cover: item.coverUrl || '/brand/tom-toeic-avatar-stylized.webp',
            title: item.title,
            englishTitle: item.title,
            locked: access.locked(item.id),
            wordCount: item.wordCount,
            href: access.locked(item.id) ? '/nang-cap/?from=vocabulary' : unitHref(slug, item.slug),
            percent: user
              ? progress.data
                ? item.wordCount
                  ? Math.round(
                      (100 * (progress.data.find(p => p.unitId === item.id)?.knownCount ?? 0)) /
                        item.wordCount
                    )
                  : 0
                : undefined
              : undefined,
            remote: Boolean(user),
          }))}
        />
      )}
    </PageContainer>
  );
}

function ApiTopic({ book, unit }: { book: ApiBook; unit: ApiUnit }) {
  const [distractorPool, setDistractorPool] = useState<DistractorWord[]>([]);
  const [distractorPoolLoading, setDistractorPoolLoading] = useState(true);
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const [state, setState] = useState<{ topic?: Topic; error?: Error }>({});
  const [retry, setRetry] = useState(0);
  const href = `/tu-vung/${bookRoute(book.slug)}/`;
  useEffect(() => {
    rememberLastTopic(href, unit.slug);
  }, [href, unit.slug]);
  useEffect(() => {
    const controller = new AbortController();
    setState({});
    setDistractorPool([]);
    setDistractorPoolLoading(true);
    // Optional enrichment never blocks the topic, and is frozen when a quiz starts.
    void vocabularyRequest<DistractorWord[]>(
      `/books/${encodeURIComponent(book.slug)}/units/${encodeURIComponent(unit.slug)}/distractor-pool`,
      { signal: controller.signal }
    )
      .then(pool => {
        if (!controller.signal.aborted) setDistractorPool(parseDistractorPool(pool));
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setDistractorPoolLoading(false);
      });
    allWords(
      `/books/${encodeURIComponent(book.slug)}/units/${encodeURIComponent(unit.slug)}/words`,
      { signal: controller.signal }
    )
      .then(words => {
        if (!controller.signal.aborted)
          setState({
            topic: {
              slug: unit.id,
              unitId: unit.id,
              title: unit.title,
              description: '',
              en: { title: unit.title, description: '' },
              level: book.slug,
              icon: 'book',
              color: '',
              words,
              source: { type: 'api', url: null, rights: 'TomTOEIC' },
            },
          });
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ error });
      });
    return () => controller.abort();
  }, [book.slug, unit.id, unit.slug, unit.title, retry]);
  if (!state.topic)
    return (
      <PageContainer className="@container max-w-[64rem] min-h-[70dvh] py-5">
        <ApiFeedback
          error={state.error}
          retry={() => setRetry(value => value + 1)}
          loading={<StudySkeleton />}
        />
      </PageContainer>
    );
  if (!state.topic.words.length)
    return (
      <PageContainer className="py-6">
        <Link href={href} className="text-link underline">
          {en ? 'Back to book' : 'Về cuốn sách'}
        </Link>
        <EmptyState
          className="mt-5"
          title={unit.title}
          description={
            en
              ? 'No words have been added to this topic yet.'
              : 'Chủ đề này chưa được nhập từ vựng.'
          }
        />
      </PageContainer>
    );
  const levelLabel = /^c1(?:[–-]c2)?$/i.test(book.level.trim()) ? 'C1–C2' : book.level;
  return (
    <TopicStudy
      distractorPoolLoading={distractorPoolLoading}
      distractorPool={distractorPool}
      topic={state.topic}
      cover={unit.coverUrl || '/brand/tom-toeic-avatar-stylized.webp'}
      bookHref={href}
      level={`${book.collection.toUpperCase()} ${levelLabel}`}
    />
  );
}
