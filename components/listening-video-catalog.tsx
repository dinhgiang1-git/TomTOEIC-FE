'use client';

import { StableContent } from './ui/stable-content';

import Link from 'next/link';
import { ArrowRight, Play, Search, Video } from 'lucide-react';
import { useEffect } from 'react';
import { videoHref, type ListeningVideoPage } from '../lib/listening-video-api';
import { useListeningResource } from './study/use-listening-resource';
import { usePreferences } from './preferences-provider';
import { ApiFeedback } from './api-feedback';
import { ReturnHighlight, useRememberedListState } from './return-highlight';
import { ListSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';

export function ListeningVideoCatalog() {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => en ? english : vi;
  const [view, setView, viewReady] = useRememberedListState('listening-videos', { query: '', search: '', level: '', page: 0 });
  const { query, search, level, page } = view;
  const setQuery = (query: string) => setView(value => ({ ...value, query }));
  const setSearch = (search: string) => setView(value => ({ ...value, search }));
  const setLevel = (level: string) => setView(value => ({ ...value, level }));
  const setPage = (page: number | ((previous: number) => number)) => setView(value => ({ ...value, page: typeof page === 'function' ? page(value.page) : page }));
  useEffect(() => {
    if (!viewReady || query.trim() === search) return;
    const timer = setTimeout(() => { setSearch(query.trim()); setPage(0); }, 300);
    return () => clearTimeout(timer);
  }, [query, search, viewReady]);
  const params = new URLSearchParams({ page: String(page), size: '12', ...(search ? { q: search } : {}), ...(level ? { level } : {}) });
  const videos = useListeningResource<ListeningVideoPage>(viewReady ? '/videos?' + params : null);
  return <ReturnHighlight as="section" scope="listening-videos" className="grid min-w-0 gap-5" aria-labelledby="youtube-library-title">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div><h2 id="youtube-library-title" className="m-0 text-section font-bold">{t('Học qua những video quen thuộc', 'Learn through familiar videos')}</h2><p className="mb-0 mt-2 text-ui text-ink-muted">{t('Bắt đầu với hội thoại chậm, rõ từ VOA Learning English.', 'Start with clear, slower conversations from VOA Learning English.')}</p></div>
      <span className="min-h-6 text-ui text-ink-muted">{videos.data ? `${videos.data.total} video` : '\u00A0'}</span>
    </div>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
      <label className="flex min-h-11 items-center gap-2 rounded-control border border-line bg-surface px-3">
        <Search size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />
        <input type="search" maxLength={100} value={query} onChange={event => setQuery(event.target.value)} aria-label={t('Tìm video luyện nghe', 'Search listening videos')} placeholder={t('Tìm bài học hoặc chủ đề…', 'Find a lesson or topic…')} className="min-w-0 w-full border-0 bg-transparent py-2 outline-none" />
      </label>
      <select value={level} onChange={event => { setLevel(event.target.value); setPage(0); }} aria-label={t('Trình độ video', 'Video level')} className="min-h-11 rounded-control border border-line bg-surface px-3">
        <option value="">{t('Mọi trình độ', 'All levels')}</option>
        {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(value => <option key={value}>{value}</option>)}
      </select>
    </div>
    <StableContent pending={!videos.data && !videos.error} contentClassName="grid gap-5" label={t('Đang cập nhật video…', 'Updating videos…')}>
    {!videos.data ? <ApiFeedback error={videos.error} retry={videos.retry} loading={<ListSkeleton kind="media" />} /> : !videos.data.items.length ? <div className="rounded-card border border-line bg-surface p-6">
      <p className="mt-0">{t('Chưa có video phù hợp với bộ lọc này.', 'No videos match these filters yet.')}</p>
      <Button size="sm" onClick={() => { setQuery(''); setSearch(''); setLevel(''); setPage(0); }}>{t('Xóa bộ lọc', 'Clear filters')}</Button>
    </div> : <>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {videos.data.items.map(video => <div className="notebook-card-hit" key={video.id}>
          <Link data-return-card={video.id} href={videoHref(video.id)} className="return-highlight-card notebook-card group flex h-full min-w-0 flex-col overflow-hidden rounded-card border-2 border-edge bg-surface text-ink no-underline shadow-card focus-visible:outline-2 focus-visible:outline-link focus-visible:outline-offset-4">
            <div className="relative isolate grid aspect-video place-items-center overflow-hidden border-b border-line bg-surface-muted">
              <Video size={36} className="absolute text-ink-muted" aria-hidden="true" />
              <img src={video.thumbnailUrl} alt="" loading="lazy" width={480} height={360} referrerPolicy="strict-origin-when-cross-origin" className="relative h-full w-full object-cover" onError={event => { event.currentTarget.hidden = true; }} />
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-control border border-edge bg-surface px-2 py-1 text-caption"><Play size={13} aria-hidden="true" />YouTube</span>
            </div>
            <div className="flex flex-1 flex-col gap-3 p-5">
              <p className="m-0 text-caption text-ink-muted">{video.channel.title} · {video.level}</p>
              <h3 className="m-0 text-learning font-bold leading-snug"><span className="notebook-card-mark">{video.title}</span></h3>
              <p className="m-0 text-ui text-ink-muted">{video.description}</p>
              <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-ui">
                <span>{video.capabilities.dictation ? t('Nghe · Chép · Nói', 'Listen · Write · Speak') : t('Nghe · Lặp đoạn · Nói theo', 'Listen · Loop · Shadow')}</span><ArrowRight size={18} className="shrink-0 text-link" aria-hidden="true" />
              </div>
            </div>
          </Link>
        </div>)}
      </div>
      {videos.data.total > videos.data.size && <nav className="flex items-center justify-between gap-3" aria-label={t('Trang video', 'Video pages')}>
        <Button size="sm" disabled={page === 0} onClick={() => setPage(value => value - 1)}>{t('Trước', 'Previous')}</Button>
        <span className="text-ui">{page + 1} / {Math.ceil(videos.data.total / videos.data.size)}</span>
        <Button size="sm" disabled={(page + 1) * videos.data.size >= videos.data.total} onClick={() => setPage(value => value + 1)}>{t('Tiếp', 'Next')}</Button>
      </nav>}
    </>}
    </StableContent>
  </ReturnHighlight>;
}
