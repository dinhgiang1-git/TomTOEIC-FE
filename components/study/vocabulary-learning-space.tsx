'use client';

import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { topicCopy, type Topic, type Word } from '../../lib/content';
import { useUnitLearning } from '../use-unit-learning';
import { usePreferences } from '../preferences-provider';
import { stopPronunciation } from '../speak-button';
import { ApiFeedback } from '../api-feedback';
import { usePageTitle } from '../ui-text';
import { Button } from '../ui/button';
import { ProgressBar } from '../ui/progress-bar';
import { PageContainer } from '../ui/page-container';

type Filter = 'all' | 'new';
type Round = { id: number; words: Word[] };

export function VocabularyLearningSpace({ topic, bookHref, level, renderPlayer }: {
  topic: Topic; cover: string; bookHref: string; level: string;
  renderPlayer: (words: Word[], finish: () => void, report: (word: Word, correct: boolean) => void, learning: ReturnType<typeof useUnitLearning>, initialMode: 'flash' | 'typing') => ReactNode;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => en ? english : vi;
  const title = topicCopy(topic, preferences.language).title;
  usePageTitle(title);
  const learning = useUnitLearning(topic);
  const [round, setRound] = useState<Round | null>(null);
  const [source, setSource] = useState<Filter>('new');
  const [size, setSize] = useState(topic.words.length);
  const sequence = useRef(0);
  const studyHeading = useRef<HTMLHeadingElement>(null);
  const ready = learning.ready && !learning.saving;
  const known = topic.words.filter(learning.known).length;
  const matches = (word: Word, selection: Filter) => selection === 'all' || !learning.known(word);
  const selectedSource = (source === 'all' && known === 0) ? 'new' : source;
  const candidates = topic.words.filter(word => matches(word, selectedSource));
  function start(words: Word[]) {
    if (!words.length) return;
    stopPronunciation(); setRound({ id: ++sequence.current, words: [...words] });
    requestAnimationFrame(() => { studyHeading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); });
  }
  function finish() {
    stopPronunciation();
    setRound(null);
    requestAnimationFrame(() => { studyHeading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); });
  }
  const filters: { id: Filter; title: string; count: number; description: string }[] = [
    { id: 'new', title: t('Chưa thuộc', 'Still learning'), count: topic.words.length - known, description: t('Tập trung vào những từ đang học', 'Focus on words you are learning') },
    { id: 'all', title: t('Tất cả', 'All words'), count: topic.words.length, description: t('Luyện lại toàn bộ chủ đề', 'Practise the whole topic') },
  ];
  const visibleFilters = filters.filter(item => item.id === 'new' || known > 0);
  const stage = round ? 1 : 0;
  return <PageContainer as="section" className="@container min-w-0 max-w-[64rem] py-[clamp(0.8rem,3vw,2.25rem)]">
    <nav aria-label={t('Điều hướng phân cấp', 'Breadcrumb')} className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
      <Link href="/so-tay-tu-vung/bo-tu/" className="text-link underline underline-offset-4">{t('Bộ từ vựng', 'Vocabulary sets')}</Link><ChevronRight size={13} aria-hidden="true"/>
      <Link href={bookHref} className="text-link underline underline-offset-4">{level}</Link><ChevronRight size={13} aria-hidden="true"/><span aria-current="page">{title}</span>
    </nav>
    <div className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-card">
      <header className="px-4 pt-5 sm:px-6 sm:pt-6">
        <p className="mb-1.5 mt-0 text-xs font-semibold text-link">{level} · {topic.words.length} {t('từ vựng', 'words')}</p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 text-[clamp(1.65rem,3vw,2.2rem)] font-bold leading-tight">{title}</h1>
          {round && <Button size="xs" variant="ghost" onClick={finish}>{t('Kết thúc lượt', 'End round')}</Button>}
        </div>
        {!round && <>
        <p className="mb-0 mt-2 text-sm text-ink-muted">{t('Chọn một nhóm từ, học theo lượt ngắn rồi ôn lại từ còn khó.', 'Choose your words, learn in short rounds, then review the tricky ones.')}</p>
        <div className="mt-5 grid gap-2 border-b border-line pb-4">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-muted">
            <span><strong className="font-semibold text-ink">{known}/{topic.words.length}</strong> {t('đã thuộc trong chủ đề', 'known in this topic')}</span>
            <span>{topic.words.length-known} {t('chưa thuộc', 'still learning')}</span>
          </div>
          <ProgressBar value={known} max={Math.max(1, topic.words.length)} aria-label={t('Tiến độ chủ đề', 'Topic progress')}/>
        </div>
        <ol aria-label={t('Các bước học', 'Learning stages')} className="m-0 grid list-none grid-cols-2 gap-2 border-b border-line px-0 py-4">
          {[t('Chọn lượt', 'Choose'), t('Học & luyện', 'Study')].map((label, index) => <li key={index} aria-current={stage === index ? 'step' : undefined} className={`flex items-center gap-2 text-xs sm:text-sm ${stage === index ? 'font-semibold text-link' : 'text-ink-muted'}`}><span className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs ${stage === index ? 'border-link bg-accent' : 'border-line'}`}>{index + 1}</span><span>{label}</span></li>)}
        </ol>
        </>}
      </header>
      {learning.error && <div className="px-4 sm:px-6"><ApiFeedback error={learning.error} retry={learning.retry}/></div>}
      <section aria-labelledby="vocabulary-round-title" className="min-w-0 px-4 py-5 sm:px-6 sm:py-6">
        <h2 ref={studyHeading} tabIndex={-1} id="vocabulary-round-title" className={round ? 'sr-only' : 'mb-4 scroll-mt-20 text-lg font-bold'}>{round ? t('Lượt học của bạn', 'Your study round') : t('Chuẩn bị lượt học', 'Set up your round')}</h2>
        {!round ? <div className="grid gap-6">
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-3 text-sm font-semibold">{t('1. Bạn muốn học nhóm từ nào?', '1. Which words would you like to study?')}</legend>
            <div className={`grid gap-2 ${visibleFilters.length === 3 ? 'sm:grid-cols-3' : visibleFilters.length === 2 ? 'sm:grid-cols-2' : ''}`}>
              {visibleFilters.map(item => <button key={item.id} type="button" aria-pressed={selectedSource===item.id} onClick={()=>setSource(item.id)} className={`min-w-0 rounded-control border p-3 text-start transition-colors ${selectedSource===item.id ? 'border-link bg-accent text-accent-ink' : 'border-line bg-surface hover:bg-surface-muted'}`}>
                <span className="flex items-center justify-between gap-2 text-sm font-semibold"><span>{item.title}</span><span className="tabular-nums">{item.count}</span></span>
                <span className="mt-1.5 block text-xs leading-relaxed opacity-75">{item.description}</span>
              </button>)}
            </div>
          </fieldset>
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-3 text-sm font-semibold">{t('2. Chọn số từ mỗi lượt', '2. Choose your round size')}</legend>
            <div className="flex flex-wrap gap-2">{[5,10,topic.words.length].filter((n,i,a)=>a.indexOf(n)===i && (n<=topic.words.length || n===5)).map(n=><Button key={n} size="sm" pressed={size===n} className="min-w-20 shadow-none" onClick={()=>setSize(n)}>{n===topic.words.length ? t('Cả bộ', 'All words') : t(`${n} từ`, `${n} words`)}</Button>)}</div>
          </fieldset>
          <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-h-10 text-sm"><p className="m-0 font-semibold" aria-live="polite">{candidates.length ? t(`${Math.min(size,candidates.length)} từ đã sẵn sàng`, `${Math.min(size,candidates.length)} words ready`) : t('Nhóm này chưa có từ', 'No words in this group')}</p><p className="mb-0 mt-1 text-xs text-ink-muted">{candidates.length ? t('Thử nhớ nghĩa trước khi lật thẻ để tự kiểm tra.', 'Recall the meaning before flipping to check yourself.') : t('Hãy chọn nhóm khác để bắt đầu.', 'Choose another group to start.')}</p></div>
            <Button variant="primary" className="shrink-0 sm:min-w-44" disabled={!ready || !candidates.length} onClick={()=>start(candidates.slice(0,size))}>{t('Bắt đầu học', 'Start learning')}<ArrowRight size={17}/></Button>
          </div>
        </div> : <div key={round.id}>{renderPlayer(round.words, finish, () => undefined, learning, 'flash')}</div>}

      </section>
    </div>
  </PageContainer>;
}
