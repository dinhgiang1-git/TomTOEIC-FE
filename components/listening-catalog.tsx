'use client';

import { ListeningIcon } from './ui/page-icons';
import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Keyboard,
  Mic,
  Search,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ReturnHighlight, useRememberedListState } from './return-highlight';
import { ListeningVideoCatalog } from './listening-video-catalog';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';
import { listeningHref, type ListeningChannel, type ListeningPage } from '../lib/listening-api';
import { cx, buttonBaseClass, buttonSizes, buttonVariants } from '../lib/ui-variants';
import { ApiFeedback } from './api-feedback';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ListSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { DropdownSelect } from './ui/dropdown-select';
import { Card } from './ui/card';
import { useListeningResource } from './study/use-listening-resource';
import {
  listeningLastKey,
  readListeningCheckpoint,
  type ListeningCheckpoint,
} from './study/use-listening-progress';

function AudioListeningCatalog() {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const { user, ready } = useProgress();
  const [view, setView, viewReady] = useRememberedListState('listening-audio', {
    channel: '',
    level: '',
    query: '',
    search: '',
    page: 0,
  });
  const { channel, level, query, search, page } = view;
  const setChannel = (channel: string) => setView(value => ({ ...value, channel }));
  const setLevel = (level: string) => setView(value => ({ ...value, level }));
  const setQuery = (query: string) => setView(value => ({ ...value, query }));
  const setSearch = (search: string) => setView(value => ({ ...value, search }));
  const setPage = (page: number | ((previous: number) => number)) =>
    setView(value => ({ ...value, page: typeof page === 'function' ? page(value.page) : page }));
  const [last, setLast] = useState<ListeningCheckpoint | null>(null);
  useEffect(() => {
    if (!viewReady || query.trim() === search) return;
    const timer = setTimeout(() => {
      setSearch(query.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, search, viewReady]);
  useEffect(() => {
    if (ready) setLast(readListeningCheckpoint(listeningLastKey(user?.id ?? 'guest')));
  }, [user?.id, ready]);
  const channels = useListeningResource<ListeningChannel[]>('/channels');
  const params = new URLSearchParams({
    page: String(page),
    size: '12',
    ...(channel ? { channel } : {}),
    ...(level ? { level } : {}),
    ...(search ? { q: search } : {}),
  });
  const lessons = useListeningResource<ListeningPage>(viewReady ? `/lessons?${params}` : null);
  return (
    <ReturnHighlight scope="listening-audio" className="grid gap-7">
      {last && !last.completed && (
        <Card
          padding="md"
          className="flex flex-wrap items-center justify-between gap-4 border-link/35 bg-accent/35"
        >
          <div>
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-link">
              {t('Tiếp tục lượt trước', 'Continue your practice')}
            </p>
            <h2 className="mb-0 mt-1 text-lg font-bold">{last.title}</h2>
          </div>
          <Link
            href={listeningHref(last.lessonId)}
            className={cx(buttonBaseClass, buttonSizes.sm, buttonVariants.primary)}
          >
            {t('Học tiếp', 'Continue')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Card>
      )}
      <section aria-labelledby="listening-library-title" className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="listening-library-title" className="m-0 text-xl font-bold">
              {t('Chọn một chủ đề để bắt đầu', 'Choose a topic to begin')}
            </h2>
            <p className="mb-0 mt-1 text-sm text-ink-muted">
              {t(
                'Các bài luyện bằng audio câu ví dụ trong bộ từ vựng.',
                'Audio practice using example sentences from the vocabulary collections.'
              )}
            </p>
          </div>
          {lessons.data && (
            <span className="text-sm text-ink-muted">
              {lessons.data.total} {t('bài luyện', 'lessons')}
            </span>
          )}
        </div>
        <div className="grid gap-3 rounded-control border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <label className="flex min-h-[var(--ctrl-h-md)] min-w-0 items-center gap-2 rounded-control border-2 border-line bg-surface px-3">
            <Search size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />
            <input
              maxLength={100}
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={t('Tìm chủ đề bạn muốn luyện…', 'Find a practice topic…')}
              aria-label={t('Tìm bài luyện nghe', 'Search listening lessons')}
              className="w-full min-w-0 border-0 bg-transparent py-1 text-ui outline-none"
              type="search"
            />
          </label>
          <DropdownSelect
            ariaLabel={t('Trình độ bài nghe', 'Listening level')}
            value={level}
            align="right"
            onChange={next => {
              setLevel(next);
              setPage(0);
            }}
            options={[
              { value: '', label: t('Mọi trình độ', 'All levels') },
              ...['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(v => ({ value: v, label: v })),
            ]}
          />
          <div
            className="flex flex-wrap gap-2 sm:col-span-2"
            role="group"
            aria-label={t('Bộ bài nghe', 'Listening collection')}
          >
            <Button
              size="xs"
              pressed={!channel}
              onClick={() => {
                setChannel('');
                setPage(0);
              }}
            >
              {t('Tất cả', 'All')}
            </Button>
            {channels.data?.map(item => (
              <Button
                key={item.id}
                size="xs"
                pressed={channel === item.code}
                onClick={() => {
                  setChannel(item.code);
                  setPage(0);
                }}
              >
                {item.title}
              </Button>
            ))}
          </div>
          {channels.error && (
            <p role="status" className="m-0 text-xs text-ink-muted sm:col-span-2">
              {t('Chưa tải được bộ lọc nguồn.', 'Collection filters could not load.')}{' '}
              <button className="underline" onClick={channels.retry}>
                {t('Thử lại', 'Retry')}
              </button>
            </p>
          )}
        </div>
        <StableContent pending={!lessons.data && !lessons.error} contentClassName="grid gap-4">
          {!lessons.data ? (
            <ApiFeedback
              error={lessons.error}
              retry={lessons.retry}
              loading={<ListSkeleton kind="audio" />}
            />
          ) : !lessons.data.items.length ? (
            <Card padding="lg" className="grid justify-items-center gap-3 text-center">
              <Search size={30} className="text-ink-muted" />
              <h3 className="m-0 text-lg font-bold">
                {t('Chưa có bài luyện phù hợp', 'No matching lessons')}
              </h3>
              <p className="m-0 text-sm text-ink-muted">
                {t('Thử đổi bộ lọc hoặc tìm một chủ đề khác.', 'Try a different filter or topic.')}
              </p>
              <Button
                size="sm"
                onClick={() => {
                  setChannel('');
                  setLevel('');
                  setQuery('');
                  setSearch('');
                  setPage(0);
                }}
              >
                {t('Xóa bộ lọc', 'Clear filters')}
              </Button>
            </Card>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {lessons.data.items.map((lesson, index) => (
                  <div key={lesson.id} className="notebook-card-hit">
                    <Link
                      data-return-card={lesson.id}
                      href={listeningHref(lesson.id)}
                      className="return-highlight-card notebook-card listening-lesson-card group flex h-full min-w-0 flex-col overflow-hidden rounded-card border-2 border-edge bg-surface text-ink no-underline shadow-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-link"
                    >
                      <div
                        className={`listening-cover listening-cover-${index % 3} flex min-h-24 items-center justify-between gap-4 border-b border-line p-5`}
                        aria-hidden="true"
                      >
                        <div>
                          <span className="text-xs font-bold tracking-widest">
                            {lesson.channel}
                          </span>
                          <p className="mb-0 mt-1 text-[2rem] font-bold leading-none">
                            {lesson.level}
                          </p>
                        </div>
                        <Headphones size={40} strokeWidth={1.35} />
                      </div>
                      <div className="flex flex-1 flex-col gap-3 p-5">
                        <h3 className="m-0 text-lg font-bold leading-snug notebook-card-heading">
                          <span className="notebook-card-mark">{lesson.title}</span>
                        </h3>
                        <p className="m-0 inline-flex items-center gap-2 text-sm text-ink-muted">
                          <BookOpen size={15} aria-hidden="true" />
                          {lesson.segmentCount} {t('câu luyện nghe', 'practice sentences')}
                        </p>
                        <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-sm">
                          <span className="text-ink-muted">
                            {t('Nghe · Chép · Nói', 'Listen · Write · Speak')}
                          </span>
                          <ArrowRight size={18} className="text-link" aria-hidden="true" />
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
              {lessons.data.total > lessons.data.size && (
                <nav
                  aria-label={t('Trang bài luyện nghe', 'Listening lesson pages')}
                  className="flex items-center justify-between gap-3"
                >
                  <Button
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setPage(value => value - 1)}
                  >
                    <ChevronLeft size={16} />
                    {t('Trước', 'Previous')}
                  </Button>
                  <span className="text-sm tabular-nums">
                    {page + 1} / {Math.ceil(lessons.data.total / lessons.data.size)}
                  </span>
                  <Button
                    size="sm"
                    disabled={(page + 1) * lessons.data.size >= lessons.data.total}
                    onClick={() => setPage(value => value + 1)}
                  >
                    {t('Tiếp', 'Next')}
                    <ChevronRight size={16} />
                  </Button>
                </nav>
              )}
            </>
          )}
        </StableContent>
      </section>
    </ReturnHighlight>
  );
}

export function ListeningCatalog({
  initialSource = 'video',
  explicitSource = false,
}: {
  initialSource?: 'video' | 'audio';
  explicitSource?: boolean;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const [sourceView, setSourceView] = useRememberedListState('listening-source', {
    source: initialSource,
  });
  useEffect(() => {
    if (explicitSource) setSourceView({ source: initialSource });
  }, [initialSource, explicitSource]);
  const source = sourceView.source === 'audio' ? 'audio' : 'video';
  const setSource = (source: 'audio' | 'video') => setSourceView({ source });
  return (
    <div className="grid min-w-0 gap-7">
      <header className="studio-library-header">
        <div>
          <p className="m-0 text-xs font-bold tracking-wide text-link">Shadowing &amp; Dictation</p>
          <h1 className="flex items-center gap-2.5 m-0 text-section font-bold">
            <ListeningIcon />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {t(
                'Nghe rõ từng câu. Tự tin nói theo.',
                'Hear each sentence. Speak with confidence.'
              )}
            </span>
          </h1>
        </div>
        <p className="m-0 text-sm text-ink-muted">
          {t('Chọn bài và luyện theo nhịp của bạn.', 'Choose a lesson and practise at your pace.')}
        </p>
      </header>

      <SegmentedControl
        size="sm"
        layout="auto"
        activeIndex={source === 'video' ? 0 : 1}
        count={2}
        role="group"
        aria-label={t('Nguồn bài luyện', 'Practice source')}
        className="w-full justify-self-start sm:w-auto"
      >
        {(['video', 'audio'] as const).map((item, index) => (
          <button
            key={item}
            type="button"
            aria-pressed={source === item}
            onClick={() => setSource(item)}
            className={cx(segmentButtonClass, source === item && 'text-action-ink')}
          >
            {index === 0
              ? t('Video YouTube', 'YouTube videos')
              : t('Câu mẫu từ vựng', 'Vocabulary sentences')}
          </button>
        ))}
      </SegmentedControl>
      <StableContent>
        {source === 'video' ? <ListeningVideoCatalog /> : <AudioListeningCatalog />}
      </StableContent>
    </div>
  );
}
