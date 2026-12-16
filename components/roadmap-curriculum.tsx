'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Check, ChevronDown, ChevronRight, Crown, Headphones, Languages, Mic, MonitorPlay, type LucideIcon } from 'lucide-react';
import { buildCurriculum, collectPages, sessionAccess, studySessions, suggestedStage, type Stage } from '../lib/roadmap-curriculum';
import { bookRoute, unitHref, type ApiCollection, type ApiUnit, type BookProgress, type UnitProgress } from '../lib/vocabulary-api';
import { vocabularyProgressChangedEvent } from '../lib/vocabulary-progress-events';
import { grammarBookPath, grammarProgressId, type GrammarBookDto, type GrammarLessonDto } from '../lib/grammar-api';
import { computeLessonProgress, grammarProgressEvent, readGrammarProgressV2, type GrammarProgressV2 } from '../lib/grammar-progress';
import { listeningHref, listeningRequest, type ListeningLesson } from '../lib/listening-api';
import { videoHref, type ListeningVideo } from '../lib/listening-video-api';
import { cx, levelBookVars } from '../lib/ui-variants';
import { useApiResource } from './use-api-resource';
import { useGrammarResource } from './use-grammar-resource';
import { PremiumSessionButton } from './roadmap-premium';
import { useEntitlementState } from './use-entitlement';
import { Resource } from './roadmap-resource';
import { useProgress } from './progress-provider';
import { useRememberedListState } from './return-highlight';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { DropdownSelect } from './ui/dropdown-select';
import { SegmentedControl } from './ui/segmented-control';

function useListeningPages<T extends { id: string }>(path: string) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ path: string; data?: T[]; error?: boolean }>({ path: '' });
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setState({ path });
    collectPages<T>(page => listeningRequest(path + '&page=' + page, { signal }))
      .then(data => { if (!signal.aborted) setState({ path, data }); })
      .catch(() => { if (!signal.aborted) setState({ path, error: true }); });
    return () => controller.abort();
  }, [path, version]);
  return { ...(state.path === path ? state : {}), retry: () => setVersion(v => v + 1) };
}

function useBookProgress(owner?: string) {
  const totals = useApiResource<BookProgress[]>(owner ? '/me/books/progress' : null, true, owner);
  const [local, setLocal] = useState<GrammarProgressV2>();
  const refresh = totals.retry;
  useEffect(() => {
    const read = () => setLocal(readGrammarProgressV2());
    const sync = () => {
      if (document.visibilityState === 'hidden') return;
      read();
      if (owner) refresh();
    };
    read();
    window.addEventListener(grammarProgressEvent, read);
    window.addEventListener('storage', read);
    window.addEventListener(vocabularyProgressChangedEvent, sync);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.removeEventListener(grammarProgressEvent, read);
      window.removeEventListener('storage', read);
      window.removeEventListener(vocabularyProgressChangedEvent, sync);
      window.removeEventListener('pageshow', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [owner, refresh]);
  return { totals, local };
}

type Translate = (vi: string, english: string) => string;
const panelId = (stage: Stage) => 'path-panel-' + stage.slug;
const grammarHref = (level: string, book: string) => '/ngu-phap/' + level + '/?book=' + encodeURIComponent(book);

export function RoadmapCurriculum({ en, score }: { en: boolean; score?: number }) {
  const { user } = useProgress();
  const t: Translate = (vi, english) => en ? english : vi;
  const [view, setView, ready] = useRememberedListState('roadmap-' + (user?.id ?? 'guest'), { track: 'TOEIC', level: '', mode: '', unit: '' });
  const billing = useEntitlementState(user?.id);
  const track = view.track === 'IELTS' ? 'IELTS' : 'TOEIC';
  const books = useApiResource<ApiCollection[]>('/collections');
  const grammar = useGrammarResource<GrammarBookDto[]>('/books');
  const { totals, local } = useBookProgress(user?.id);
  const audio = useListeningPages<ListeningLesson>('/lessons?size=50&channel=' + track);
  const videos = useListeningPages<ListeningVideo>('/videos?size=60');
  const path = buildCurriculum(track, books.data, grammar.data, audio.data, videos.data, totals.data, local);
  const next = suggestedStage(path, score);
  const loading = (!books.data && !books.error) || (!grammar.data && !grammar.error);
  const loadingAudio = !audio.data && !audio.error;
  const errors = [
    { source: books, name: t('từ vựng', 'vocabulary') },
    { source: grammar, name: t('ngữ pháp', 'grammar') },
    { source: audio, name: 'audio' }, { source: videos, name: 'video' },
    { source: totals, name: t('tiến độ từ vựng', 'vocabulary progress') },
  ].filter(item => item.source.error);

  function togglePanel(stage: Stage, mode: 'study' | 'listen') {
    const collapse = view.level === stage.slug && view.mode === mode;
    setView({ track, mode, level: collapse ? '' : stage.slug, unit: view.level === stage.slug ? view.unit : '' });
  }

  return <section className="@container min-w-0" aria-labelledby="path-title">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 id="path-title" className="m-0 text-section font-bold">{t('Hành trình từ A1 đến C1–C2', 'Your path from A1 to C1–C2')}</h2>
      <SegmentedControl count={2} activeIndex={track === 'IELTS' ? 1 : 0} role="group" aria-label={t('Bộ từ vựng', 'Vocabulary series')}>
        {['TOEIC', 'IELTS'].map(name => <button type="button" key={name} disabled={!ready}
          onClick={() => { if (track !== name) setView({ track: name, level: '', mode: '', unit: '' }); }}>{name}</button>)}
      </SegmentedControl>
    </div>
    {errors.length > 0 && <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 text-sm">
      {t('Chưa tải được ', 'Could not load ')}{errors.map(item => item.name).join(', ')}.
      <Button size="sm" onClick={() => errors.forEach(item => item.source.retry())}>{t('Thử lại', 'Retry')}</Button>
    </div>}
    <ol className="relative m-0 grid list-none gap-4 p-0 before:absolute before:inset-y-4 before:left-[2.25rem] before:hidden before:border-l-[3px] before:border-dashed before:border-line @2xl:before:block">
      {path.map(stage => {
        const { book, rules, words, patterns } = stage;
        const access = sessionAccess(stage, billing);
        const listening = view.level === stage.slug && view.mode === 'listen';
        // A remembered panel must pass the same check as a new click.
        const studying = view.level === stage.slug && view.mode === 'study' && Boolean(book)
          && (access === 'premium' || (access === 'free' && !loading));
        const expanded = listening || studying;
        const suggested = stage === next && !loading && !totals.loading;
        const showActivity = Boolean(words?.started || patterns?.started);
        const hasAudio = Boolean(stage.audio?.length || stage.videos?.length);
        const portrait = <svg viewBox="0 0 144 136" fill="none" stroke="#19283e" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className="w-full pt-1" aria-hidden>
          <use href={'/brand/book-covers.svg#' + track.toLowerCase() + '-' + stage.slug} />
        </svg>;
        const media = [stage.audio?.length && stage.audio.length + ' audio', stage.videos?.length && stage.videos.length + t(' video', ' videos')].filter(Boolean);
        return <li key={stage.slug} className={cx('relative grid min-w-0 items-start gap-4 @2xl:grid-cols-[4.5rem_minmax(0,1fr)]', levelBookVars[stage.slug])}>
          <div aria-hidden="true" className="mt-1 hidden overflow-hidden rounded-card border-edge bg-[var(--cover-paper)] shadow-card @2xl:block">
            {portrait}
            <div className="bg-[var(--cover-ink)] py-1 text-center text-sm font-bold text-white">{stage.label}</div>
          </div>
          <Card as="article" className={cx('min-w-0', suggested && 'ring-2 ring-link')} aria-labelledby={'path-' + stage.slug}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h3 id={'path-' + stage.slug} className="m-0 text-xl font-bold">
                <span className="mr-2 inline-flex items-center gap-1 overflow-hidden rounded-control bg-[var(--cover-paper)] pr-2 align-middle text-base text-[var(--cover-ink)] @2xl:hidden">
                  <span className="w-9">{portrait}</span>{stage.label}
                </span>
                <span className="hidden @2xl:inline">{stage.label} · </span>{t(...stage.name)}
              </h3>
              {(suggested || stage.booksDone || stage.started) && <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-ink">
                {stage.booksDone ? t('Đã xong hai sách', 'Both books complete') : stage.started ? t('Đang học', 'In progress') : t('Gợi ý cho bạn', 'Suggested')}
              </span>}
              {book && (access !== 'free' ? <PremiumSessionButton key={track + access} access={access} en={en} count={book.topicCount}
                level={stage.label} expanded={studying} panelId={panelId(stage)} retry={billing.retry}
                toggle={() => togglePanel(stage, 'study')} />
              : <Button size="sm" variant={suggested ? 'primary' : 'ghost'} className="ml-auto" disabled={loading} aria-expanded={studying}
                aria-controls={studying ? panelId(stage) : undefined} onClick={() => togglePanel(stage, 'study')}>
                {book.topicCount}{t(' buổi học', ' study sessions')}
                <ChevronDown size={16} aria-hidden className={studying ? 'rotate-180' : ''} />
              </Button>)}
            </div>
            <p className="mb-3 mt-1 text-ui text-ink-muted">{t(...stage.goal)}</p>
            <div className="grid gap-3 @min-[36rem]:grid-cols-3">
              <Resource kind="vocabulary" showActivity={showActivity} title={t('Từ vựng ', 'Vocabulary · ') + track} premium={book?.premium}
                href={book && '/tu-vung/' + bookRoute(book.slug) + '/'}
                detail={book ? book.topicCount + t(' chủ đề · ', ' topics · ') + book.wordCount + t(' từ', ' words') : ''} loading={!books.data && !books.error} t={t}
                progress={words && { value: words.knownCount!, total: words.totalCount!, label: t('từ đã thuộc', 'words learned') }} />
              <Resource kind="grammar" showActivity={showActivity} title={t('Ngữ pháp', 'Grammar')} premium={rules?.premium}
                href={rules && grammarHref(stage.slug, rules.slug)} loading={!grammar.data && !grammar.error} t={t}
                detail={rules ? rules.lessonCount + t(' bài · ', ' lessons · ') + rules.patternCount + t(' mẫu', ' patterns') : ''}
                progress={patterns && { value: patterns.masteredCount, total: patterns.totalPatterns, label: t('mẫu trên máy này', 'patterns on device') }} />
              <Resource kind="listening" showActivity={showActivity} title={t('Nghe & nhại', 'Listening & shadowing')} detail={media.join(' · ')} t={t}
                loading={loadingAudio || (!videos.data && !videos.error)}
                onClick={hasAudio ? () => togglePanel(stage, 'listen') : undefined} expanded={listening} />
            </div>
            {expanded && <div id={panelId(stage)} className="mt-4 border-t border-line pt-4">
              {listening ? <ListeningList stage={stage} t={t} /> : book && <SessionPlan key={book.id} stage={stage} owner={user?.id}
                local={local} loadingAudio={loadingAudio} unitId={view.unit} choose={unit => setView(v => ({ ...v, unit }))} t={t} />}
            </div>}
          </Card>
        </li>;
      })}
    </ol>
    {path.some(s => s.book?.premium || s.rules?.premium) && <p className="mb-0 mt-4 flex items-center gap-2 text-sm text-ink-muted">
      <Crown size={16} aria-hidden />{t('Sách có biểu tượng vương miện thuộc gói Premium.', 'Books marked with a crown are part of Premium.')}
    </p>}
  </section>;
}

function PracticeLink({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: ReactNode }) {
  return <Link prefetch={false} href={href} className="inline-flex min-h-9 items-center gap-2 text-ui font-semibold text-link hover:underline">
    <Icon size={16} className="shrink-0" aria-hidden />{children}
  </Link>;
}

function ListeningList({ stage, t }: { stage: Stage; t: Translate }) {
  return <div className="grid gap-4">
    {!!stage.videos?.length && <div>
      <h4 className="m-0 text-base font-bold">Video · {stage.label}</h4>
      <div className="mt-2 grid gap-x-4 gap-y-1 @2xl:grid-cols-2">
        {stage.videos.map(v => <PracticeLink key={v.id} href={videoHref(v.id)} icon={MonitorPlay}>{v.title}</PracticeLink>)}
      </div>
    </div>}
    {!!stage.audio?.length && <div>
      <h4 className="m-0 text-base font-bold">{t('Chép chính tả & nhại theo chủ đề', 'Dictation & shadowing by topic')}</h4>
      <div className="mt-2 grid gap-x-4 gap-y-1 @lg:grid-cols-2 @3xl:grid-cols-3">
        {stage.audio.map(a => <PracticeLink key={a.id} href={listeningHref(a.id)} icon={Headphones}>{a.title}</PracticeLink>)}
      </div>
    </div>}
  </div>;
}

function SessionPlan({ stage, owner, local, loadingAudio, unitId, choose, t }: {
  stage: Stage; owner?: string; local?: GrammarProgressV2; loadingAudio: boolean; unitId: string; choose: (unit: string) => void; t: Translate;
}) {
  const book = stage.book!;
  const slug = encodeURIComponent(book.slug);
  const units = useApiResource<ApiUnit[]>('/books/' + slug + '/units');
  const lessons = useGrammarResource<GrammarLessonDto[]>(stage.rules ? grammarBookPath(stage.rules.slug) + '/lessons' : null);
  const progress = useApiResource<UnitProgress[]>(owner ? '/me/books/' + slug + '/progress' : null, true, owner);
  if (units.error) return <Button size="sm" onClick={units.retry}>{t('Tải lại chủ đề', 'Retry topics')}</Button>;
  if (!units.data || progress.loading || (stage.rules && !lessons.data && !lessons.error)) {
    return <p role="status" className="m-0">{t('Đang xếp buổi học…', 'Preparing sessions…')}</p>;
  }
  const sessions = studySessions(units.data, lessons.data ?? [], stage.audio ?? [], progress.data);
  const ruleProgress = (lesson: GrammarLessonDto) => {
    const key = grammarProgressId(stage.rules!.slug, lesson.id);
    return computeLessonProgress(local?.lessons[key], lesson.patternCount).percent;
  };
  const selected = sessions.find(s => s.unit.id === unitId)
    ?? sessions.find(s => s.known && s.known < s.unit.wordCount)
    ?? sessions.find(s => s.lessons.some(l => ruleProgress(l) > 0 && ruleProgress(l) < 100))
    ?? sessions.find(s => s.known !== s.unit.wordCount || s.lessons.some(l => ruleProgress(l) < 100))
    ?? sessions[0];
  if (!selected) return <p className="m-0">{t('Chưa có chủ đề.', 'No topics available.')}</p>;
  const index = sessions.indexOf(selected);
  const label = t('Buổi ', 'Session ');
  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="m-0 text-lg font-bold">{t('Buổi học gợi ý', 'Suggested session')} · {stage.label}</h4>
      <DropdownSelect ariaLabel={t('Chọn buổi học', 'Choose session')} value={selected.unit.id} onChange={choose}
        options={sessions.map((s, i) => ({ value: s.unit.id, label: label + (i + 1) + ' · ' + s.unit.title }))}
        className="w-full min-w-0 @lg:w-80" />
    </div>
    <div className="grid gap-3 @2xl:grid-cols-3">
      <div>
        <strong className="block text-sm">{t('1. Học từ theo chủ đề', '1. Learn the words')}</strong>
        <PracticeLink href={unitHref(book.slug, selected.unit.slug)} icon={BookOpen}>{selected.unit.title} · {selected.known !== undefined ? selected.known + '/' : ''}{selected.unit.wordCount}{t(' từ', ' words')}</PracticeLink>
        {progress.error && <Button size="sm" onClick={progress.retry}>{t('Tải lại tiến độ', 'Retry progress')}</Button>}
      </div>
      <div>
        <strong className="block text-sm">{t('2. Đặt câu với từ mới', '2. Use the words in sentences')}</strong>
        {selected.lessons.map(lesson => {
          const done = ruleProgress(lesson) === 100;
          return <div key={lesson.id}><PracticeLink icon={done ? Check : Languages} href={grammarHref(stage.slug, stage.rules!.slug) + '&lesson=' + encodeURIComponent(lesson.slug)}>
            {t(lesson.titleVi || lesson.titleEn || lesson.slug, lesson.titleEn || lesson.titleVi || lesson.slug)}
          </PracticeLink></div>;
        })}
        {lessons.error ? <Button size="sm" onClick={lessons.retry}>{t('Tải lại ngữ pháp', 'Retry grammar')}</Button>
          : !selected.lessons.length && <p className="m-0 text-sm">{t('Ôn lại một mẫu câu đã học.', 'Review a familiar pattern.')}</p>}
      </div>
      <div>
        <strong className="block text-sm">{t('3. Nghe và nói lại', '3. Listen and repeat')}</strong>
        {loadingAudio ? <span role="status" className="block text-sm">{t('Đang tải bài nghe…', 'Loading audio…')}</span> : selected.audio ? <PracticeLink icon={Headphones} href={listeningHref(selected.audio.id)}>{selected.audio.title} · {selected.audio.segmentCount}{t(' câu', ' sentences')}</PracticeLink>
          : <PracticeLink icon={Mic} href="/luyen-noi/">{t('Luyện nói', 'Speaking practice')}</PracticeLink>}
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Button size="sm" disabled={!index} onClick={() => choose(sessions[index - 1].unit.id)}>{t('Buổi trước', 'Previous')}</Button>
      <span aria-live="polite" className="text-sm tabular-nums text-ink-muted">{label}{index + 1}/{sessions.length}</span>
      <Button size="sm" disabled={index + 1 >= sessions.length} onClick={() => choose(sessions[index + 1].unit.id)}>{t('Buổi tiếp', 'Next')}<ChevronRight size={15} aria-hidden /></Button>
    </div>
  </div>;
}
