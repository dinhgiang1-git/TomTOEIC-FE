'use client';
import { usePremiumPrompt } from './premium-prompt';
import { PremiumMark } from './premium-mark';

import { useContentAccess } from './use-content-access';
import Link from 'next/link';
import { ChevronRight, Headphones, Play, Search, Video } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import {
  videoHref,
  videoPracticeLabel,
  videoTime,
  type ListeningVideo,
  type ListeningVideoPage,
} from '../lib/listening-video-api';
import { cx } from '../lib/ui-variants';
import { ApiFeedback } from './api-feedback';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ReturnHighlight, useRememberedListState } from './return-highlight';
import { useListeningResource } from './study/use-listening-resource';
import { useVideoShelfProgress } from './study/use-video-shelf-progress';
import { Button } from './ui/button';
import { DropdownSelect } from './ui/dropdown-select';
import { ListSkeleton } from './ui/loading-skeleton';
import { StableContent } from './ui/stable-content';

const TOPIC_ORDER = [
  'elia-english-podcast',
  'thirty-minute-everyday',
  'twenty-five-minute-everyday',
  'workplace-office',
  'everyday-conversations',
  'bbc-6-minute-english',
  'ted-ed-ideas',
  'voa-learning-english',
] as const;

const TOPIC_SUBTITLES: Record<string, [string, string]> = {
  'elia-english-podcast': [
    'Podcast hội thoại 2 người chậm rãi, rõ âm về thói quen, tư duy và phỏng vấn (A2–B1)',
    'Clear, natural two-host podcast conversations on daily habits, mindset & interviews (A2–B1)',
  ],
  'thirty-minute-everyday': [
    'Hội thoại đời sống & công việc dài 23–30 phút giàu cụm từ giao tiếp tự nhiên (A2–B1)',
    'Practical 23–30 minute real-life & workplace English podcast conversations (A2–B1)',
  ],
  'twenty-five-minute-everyday': [
    'Podcast nâng cao giàu phrasal verbs, collocations và nối âm chuẩn bản xứ (B2–C1)',
    'Advanced real-life conversations packed with phrasal verbs, collocations & connected speech (B2–C1)',
  ],
  'workplace-office': [
    'Họp nhóm, email và giao tiếp văn phòng sát thực tế TOEIC (A2–B2)',
    'Office meetings, work emails & workplace English for TOEIC (A2–B2)',
  ],
  'everyday-conversations': [
    'Hội thoại đời thường ngắn, chậm rãi cho người mới bắt đầu (A1)',
    'Short, clear everyday English conversations for beginners (A1)',
  ],
  'bbc-6-minute-english': [
    'Hội thoại ngắn 6 phút chuẩn Anh–Anh, giàu từ vựng & ngữ điệu tự nhiên (B1–B2)',
    'Iconic 6-minute British English discussions rich in everyday vocabulary (B1–B2)',
  ],
  'ted-ed-ideas': [
    'Bài nói ngắn 4–6 phút về não bộ, thói quen và cách học hiệu quả (B1–B2)',
    'Short 4–6 minute animated talks on learning, habits & the brain (B1–B2)',
  ],
};

function VideoCard({
  locked,
  video,
  progress,
  t,
}: {
  locked: boolean;
  video: ListeningVideo;
  progress?: { positionMs: number; completed: boolean };
  t: (vi: string, en: string) => string;
}) {
  const promptPremium = usePremiumPrompt();
  const creator = video.author || video.channel.title;
  return (
    <div className="notebook-card-hit">
      <Link
        data-return-card={video.id}
        aria-haspopup={locked ? 'dialog' : undefined}
        onClick={
          locked
            ? event => promptPremium('video', video.title, event, { contentId: video.id })
            : undefined
        }
        href={locked ? '/nang-cap/?from=video' : videoHref(video.id)}
        className="return-highlight-card notebook-card group flex h-full min-w-0 flex-col overflow-hidden rounded-card border-2 border-edge/80 bg-surface text-ink no-underline shadow-[1.5px_1.5px_0_var(--nh-shadow-color)] focus-visible:outline-2 focus-visible:outline-link focus-visible:outline-offset-4"
      >
        <div className="relative isolate grid aspect-video place-items-center overflow-hidden border-b border-line bg-surface-muted">
          <Video size={32} className="absolute text-ink-muted/60" aria-hidden="true" />
          <img
            src={video.thumbnailUrl}
            alt=""
            loading="lazy"
            width={480}
            height={360}
            referrerPolicy="strict-origin-when-cross-origin"
            className="relative h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
            onError={event => {
              event.currentTarget.hidden = true;
            }}
          />
          <span className="absolute top-2 left-2 rounded-[5px] border border-edge/70 bg-surface/95 px-1.5 py-0.5 text-[11px] font-bold leading-none text-ink shadow-[1px_1px_0_var(--nh-shadow-color)]">
            {video.level}
          </span>
          {video.durationMs && video.durationMs > 0 ? (
            <span className="absolute right-2 bottom-2 rounded-[5px] bg-[#141923]/88 px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums text-white">
              {videoTime(video.durationMs)}
            </span>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-3.5">
          <h3 className="m-0 line-clamp-2 text-[0.9375rem] font-bold leading-snug text-ink">
            <span className="notebook-card-mark">{video.title}</span>
          </h3>
          <div className="flex items-center justify-between gap-2">
            <p className="m-0 truncate text-xs text-ink-muted">{creator}</p>
            {locked && <PremiumMark />}
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2 text-[11.5px] text-ink-muted">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 font-medium">
              {video.cueCount > 0 && video.capabilities.timedTranscript ? (
                <Headphones size={11} aria-hidden="true" />
              ) : (
                <Play size={10} aria-hidden="true" />
              )}
              {t(videoPracticeLabel(video, false), videoPracticeLabel(video, true))}
            </span>
            {progress ? (
              <span className="inline-flex items-center rounded-full bg-accent/65 px-2 py-0.5 font-semibold text-link">
                {progress.completed
                  ? t('Đã luyện xong', 'Completed')
                  : t('Đang ở ', 'At ') + videoTime(progress.positionMs)}
              </span>
            ) : null}
          </div>
        </div>
      </Link>
    </div>
  );
}

export function ListeningVideoCatalog() {
  const { preferences } = usePreferences();
  const { user, ready } = useProgress();
  const access = useContentAccess(user?.id);
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);

  const [view, setView, viewReady] = useRememberedListState('listening-videos', {
    query: '',
    search: '',
    level: '',
    channel: '',
    page: 0,
  });
  const { query, search, level, channel, page } = view;
  const setQuery = (next: string) => setView(value => ({ ...value, query: next }));
  const setSearch = (next: string) => setView(value => ({ ...value, search: next }));
  const setLevel = (next: string) => setView(value => ({ ...value, level: next, page: 0 }));
  const setChannel = (next: string) => setView(value => ({ ...value, channel: next, page: 0 }));

  useEffect(() => {
    if (!viewReady || query.trim() === search) return;
    const timer = setTimeout(() => {
      setSearch(query.trim());
    }, 260);
    return () => clearTimeout(timer);
  }, [query, search, viewReady]);

  const params = new URLSearchParams({
    page: String(page),
    size: '60',
    ...(search ? { q: search } : {}),
    ...(level ? { level } : {}),
  });
  const videos = useListeningResource<ListeningVideoPage>(viewReady ? '/videos?' + params : null);
  const allItems = videos.data?.items ?? [];

  const shelf = useVideoShelfProgress(allItems, user?.id ?? 'guest', !!user, ready);
  const resume = shelf.values;

  const groups = useMemo(() => {
    const map = new Map<string, { code: string; title: string; items: ListeningVideo[] }>();
    for (const item of allItems) {
      const code = item.channel.code;
      const existing = map.get(code);
      if (existing) existing.items.push(item);
      else map.set(code, { code, title: item.channel.title, items: [item] });
    }
    return [...map.values()].sort((a, b) => {
      const ia = TOPIC_ORDER.indexOf(a.code as (typeof TOPIC_ORDER)[number]);
      const ib = TOPIC_ORDER.indexOf(b.code as (typeof TOPIC_ORDER)[number]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [allItems]);

  const activeGroup = channel ? groups.find(g => g.code === channel) : null;
  const filteredItems = activeGroup ? activeGroup.items : allItems;
  const showShelves = !channel && !search && !level && groups.length > 1;

  return (
    <ReturnHighlight
      as="section"
      scope="listening-videos"
      className="grid min-w-0 gap-5"
      aria-labelledby="youtube-library-title"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="youtube-library-title" className="m-0 text-section font-bold">
            {t('Video YouTube theo chủ đề', 'Curated YouTube topics')}
          </h2>
          <p className="mb-0 mt-1 text-ui text-ink-muted">
            {t(
              'Chọn chủ đề bạn thích để luyện nghe – nói theo (Shadowing) từ A1 đến C1.',
              'Pick a topic you enjoy and practise Shadowing from A1 to C1.'
            )}
          </p>
        </div>
        <span className="min-h-6 text-caption font-semibold tabular-nums text-ink-muted">
          {videos.data ? `${filteredItems.length} video` : '\u00A0'}
        </span>
      </div>

      {/* Topic channel bar + search & level filter */}
      <div className="grid gap-3">
        {groups.length > 1 && (
          <div
            className="flex flex-wrap items-center gap-1.5 border-b border-line pb-2.5"
            role="tablist"
            aria-label={t('Chủ đề video', 'Video topics')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={!channel}
              onClick={() => setChannel('')}
              className={cx(
                'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                !channel
                  ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                  : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
              )}
            >
              <span>{t('Tất cả chủ đề', 'All topics')}</span>
              <span className="opacity-75 tabular-nums">{allItems.length}</span>
            </button>
            {groups.map(group => {
              const selected = channel === group.code;
              return (
                <button
                  key={group.code}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setChannel(group.code)}
                  className={cx(
                    'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                    selected
                      ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                      : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
                  )}
                >
                  <span>{group.title}</span>
                  <span className="opacity-75 tabular-nums">{group.items.length}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
          <label className="flex min-h-[var(--ctrl-h-md)] items-center gap-2 rounded-control border-2 border-line bg-surface px-3">
            <Search size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
            <input
              type="search"
              maxLength={100}
              value={query}
              onChange={event => setQuery(event.target.value)}
              aria-label={t('Tìm video luyện nghe', 'Search listening videos')}
              placeholder={t('Tìm bài học, kênh hoặc chủ đề…', 'Find a lesson, channel or topic…')}
              className="min-w-0 w-full border-0 bg-transparent py-1 text-ui outline-none"
            />
          </label>
          <DropdownSelect
            value={level}
            onChange={setLevel}
            ariaLabel={t('Trình độ video', 'Video level')}
            align="right"
            options={[
              { value: '', label: t('Mọi trình độ', 'All levels') },
              ...['A1', 'A2', 'B1', 'B2', 'C1'].map(v => ({ value: v, label: v })),
            ]}
          />
        </div>
      </div>

      {shelf.error && (
        <p className="m-0 text-xs text-ink-muted" role="status">
          {t('Chưa tải được vị trí học.', 'Saved positions are unavailable.')}{' '}
          <button className="underline" onClick={shelf.retry}>
            {t('Thử lại', 'Retry')}
          </button>
        </p>
      )}

      <StableContent
        pending={!videos.data && !videos.error}
        contentClassName="grid gap-7"
        label={t('Đang cập nhật video…', 'Updating videos…')}
      >
        {!videos.data ? (
          <ApiFeedback
            error={videos.error}
            retry={videos.retry}
            loading={<ListSkeleton kind="media" />}
          />
        ) : !filteredItems.length ? (
          <div className="rounded-card border border-line bg-surface p-5">
            <p className="mt-0 text-ui text-ink-muted">
              {t('Chưa có video phù hợp với bộ lọc này.', 'No videos match these filters yet.')}
            </p>
            <Button
              size="sm"
              onClick={() => {
                setView({ query: '', search: '', level: '', channel: '', page: 0 });
              }}
            >
              {t('Xóa bộ lọc', 'Clear filters')}
            </Button>
          </div>
        ) : showShelves ? (
          <div className="grid gap-7">
            {groups.map(group => {
              const sub = TOPIC_SUBTITLES[group.code];
              const preview = group.items.slice(0, 4);
              return (
                <section
                  key={group.code}
                  aria-labelledby={`topic-shelf-${group.code}`}
                  className="grid gap-3.5"
                >
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="inline-block h-4 w-1 rounded-full bg-action"
                        />
                        <h3
                          id={`topic-shelf-${group.code}`}
                          className="m-0 text-learning font-bold text-ink"
                        >
                          {group.title}
                        </h3>
                        <span className="text-xs font-medium text-ink-muted tabular-nums">
                          ({group.items.length} {t('bài học', 'lessons')})
                        </span>
                      </div>
                      {sub && (
                        <p className="mb-0 mt-1 text-xs text-ink-muted">{en ? sub[1] : sub[0]}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setChannel(group.code)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-control border border-edge/20 bg-surface px-2.5 py-1 text-xs font-semibold text-link transition-colors hover:border-link/40 hover:bg-accent/35"
                    >
                      {t('Xem tất cả', 'View all')}
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {preview.map(video => (
                      <VideoCard
                        locked={access.locked(video.id)}
                        key={video.id}
                        video={video}
                        progress={resume[video.id]}
                        t={t}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="grid gap-4">
            {activeGroup && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="m-0 text-learning font-bold text-ink">{activeGroup.title}</h3>
                  {TOPIC_SUBTITLES[activeGroup.code] && (
                    <p className="mb-0 mt-0.5 text-xs text-ink-muted">
                      {en
                        ? TOPIC_SUBTITLES[activeGroup.code][1]
                        : TOPIC_SUBTITLES[activeGroup.code][0]}
                    </p>
                  )}
                </div>
                <Button size="xs" variant="ghost" onClick={() => setChannel('')}>
                  {t('← Tất cả chủ đề', '← All topics')}
                </Button>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredItems.map(video => (
                <VideoCard
                  locked={access.locked(video.id)}
                  key={video.id}
                  video={video}
                  progress={resume[video.id]}
                  t={t}
                />
              ))}
            </div>
          </div>
        )}
      </StableContent>
    </ReturnHighlight>
  );
}
