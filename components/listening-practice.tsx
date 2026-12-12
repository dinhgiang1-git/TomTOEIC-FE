'use client';

import { StableContent } from './ui/stable-content';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Headphones, Keyboard, Mic, RotateCcw } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '../lib/vocabulary-api';
import { listeningLessonPath, listeningRequest, type ListeningCheck, type ListeningDetail, type ListeningMode, type ListeningReference, type ListeningSegment } from '../lib/listening-api';
import { cx, buttonBaseClass, buttonSizes, buttonVariants } from '../lib/ui-variants';
import { ApiFeedback } from './api-feedback';
import { ListeningVideoLesson } from './listening-video-lesson';
import { ListeningCatalog } from './listening-catalog';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ListeningAudio } from './study/listening-audio';
import { ListeningRecorder } from './study/listening-recorder';
import { useAttemptDuration } from './study/use-attempt-duration';
import { useListeningResource } from './study/use-listening-resource';
import { useListeningProgress } from './study/use-listening-progress';
import { MediaLessonSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { EmptyState } from './ui/empty-state';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';

export function ListeningPractice() {
  const search = useSearchParams();
  const lessonId = search.get('lesson');
  const videoId = search.get('video');
  const source = search.get('source') === 'audio' ? 'audio' : 'video';
  return <PageContainer className="@container py-[clamp(0.8rem,3vw,2.25rem)]">{videoId ? <ListeningVideoLesson key={videoId} id={videoId} /> : lessonId ? <ListeningLesson key={lessonId} id={lessonId} /> : <ListeningCatalog key={source} initialSource={source} explicitSource={search.has('source')} />}</PageContainer>;
}
function ListeningLesson({ id }: { id: string }) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const { user, ready } = useProgress();
  const resource = useListeningResource<ListeningDetail>(listeningLessonPath(id));
  const back = <Link href="/luyen-nghe/?source=audio" className="mb-4 inline-flex items-center gap-2 text-sm text-link underline underline-offset-4"><ArrowLeft size={15} aria-hidden="true" />{en ? 'Listening library' : 'Thư viện bài nghe'}</Link>;
  if (!resource.data || !ready) return <>{back}{resource.error instanceof ApiError && resource.error.status === 404 ? <EmptyState title={en ? 'Lesson not found' : 'Không tìm thấy bài luyện'} description={en ? 'This lesson may no longer be available.' : 'Bài này có thể không còn khả dụng. Hãy chọn bài khác trong thư viện.'} /> : <ApiFeedback error={resource.error} retry={resource.retry} loading={<MediaLessonSkeleton />} />}</>;
  if (!resource.data.segments.length) return <>{back}<EmptyState title={en ? 'No playable sentences yet' : 'Bài này chưa có câu nghe khả dụng'} /></>;
  return <>{back}<ListeningWorkspace key={`${id}:${resource.data.contentVersion}:${user?.id ?? 'guest'}`} lesson={resource.data} owner={user?.id ?? 'guest'} account={!!user} reload={resource.retry} en={en} /></>;
}
function ListeningWorkspace({ lesson, owner, account, reload, en }: { lesson: ListeningDetail; owner: string; account: boolean; reload: () => void; en: boolean }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const progress = useListeningProgress(lesson, owner, account);
  const title = useRef<HTMLHeadingElement>(null);
  const [showSentences, setShowSentences] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const index = Math.max(0, lesson.segments.findIndex(item => item.id === progress.checkpoint.segmentId));
  const segment = lesson.segments[index];
  const mode = progress.checkpoint.mode;
  const modes = [
    { id: 'listen' as const, name: t('Nghe hiểu', 'Listen'), icon: Headphones },
    ...(lesson.capabilities.dictation ? [{ id: 'dictation' as const, name: t('Chép chính tả', 'Dictation'), icon: Keyboard }] : []),
    ...(lesson.capabilities.shadowing ? [{ id: 'shadow' as const, name: t('Nói theo', 'Shadow'), icon: Mic }] : []),
  ];
  const selectedMode = modes.some(item => item.id === mode) ? mode : 'listen';
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  function move(position: number) { if (position < 0 || position >= lesson.segments.length) return; setFinishing(false); progress.save({ segmentId: lesson.segments[position].id, completed: false }); }
  return <div className="grid gap-5 [overflow-anchor:none]">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="mb-2 mt-0 text-xs font-bold tracking-wide text-link">{lesson.channel} · {lesson.level} · {lesson.segmentCount} {t('câu', 'sentences')}</p><h1 ref={title} tabIndex={-1} className="m-0 text-[clamp(1.6rem,3vw,2.25rem)] font-bold leading-tight outline-none">{lesson.title}</h1></div><span className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-muted" role="status">{progress.storageError ? t('Chưa lưu được trên thiết bị', 'Device storage unavailable') : progress.status === 'saving' ? t('Đang lưu…', 'Saving…') : progress.status === 'synced' ? t('Đã đồng bộ', 'Synced') : account ? t('Lưu trên thiết bị', 'Saved on device') : t('Lượt học trên thiết bị', 'Practice on this device')}</span></header>
    {(progress.status === 'error' || progress.status === 'conflict') && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface p-3 text-sm"><span>{progress.status === 'conflict' ? t('Tiến độ tài khoản đã thay đổi ở nơi khác. Tải lại trước khi đồng bộ tiếp.', 'Account progress changed elsewhere. Reload before syncing.') : t('Chưa đồng bộ được tài khoản. Bạn vẫn có thể học trên thiết bị này.', 'Account sync is unavailable. You can continue on this device.')}</span><Button size="xs" onClick={progress.reload}>{t('Tải tiến độ tài khoản', 'Reload account progress')}</Button></div>}
    {!progress.ready ? <ApiFeedback /> : progress.needsReset ? <Card padding="lg" className="grid gap-4"><h2 className="m-0 text-lg font-bold">{t('Nội dung bài đã được cập nhật', 'Lesson content has changed')}</h2><p className="m-0 text-sm text-ink-muted">{t('Vị trí lưu trước thuộc phiên bản cũ. Bắt đầu lại với nội dung mới để tiếp tục.', 'Your saved position belongs to an older version. Start with the updated content to continue.')}</p><Button variant="primary" className="justify-self-start" onClick={progress.reset}>{t('Bắt đầu phiên bản mới', 'Start updated lesson')}</Button></Card> : finishing ? <Card padding="lg" className="grid justify-items-center gap-4 py-10 text-center"><span className="grid size-14 place-items-center rounded-full bg-success/15 text-success"><Check size={28} /></span><h2 className="m-0 text-2xl font-bold">{t('Đã hoàn thành lượt luyện!', 'Practice complete!')}</h2><p className="m-0 max-w-[50ch] text-sm text-ink-muted">{t('Bạn đã đến cuối bài. Có thể luyện lại với chép chính tả hoặc nói theo để thử một cách học khác.', 'You reached the end. Try dictation or shadowing for a different kind of practice.')}</p><div className="flex flex-wrap justify-center gap-3"><Button onClick={() => move(0)}><RotateCcw size={16} />{t('Luyện lại', 'Practise again')}</Button><Link href="/luyen-nghe/" className={cx(buttonBaseClass, buttonSizes.md, buttonVariants.primary)}>{t('Chọn bài khác', 'Choose another lesson')}<ArrowRight size={16} /></Link></div></Card> : <>
      <div className="flex flex-wrap items-center justify-between gap-3"><SegmentedControl role="tablist" aria-label={t('Cách luyện nghe', 'Practice mode')} activeIndex={modes.findIndex(item => item.id === selectedMode)} count={modes.length} className="w-full sm:w-fit">{modes.map((item, position) => <button key={item.id} role="tab" aria-label={item.name} id={`listening-mode-${item.id}`} aria-selected={item.id === selectedMode} aria-controls="listening-workspace-panel" tabIndex={item.id === selectedMode ? 0 : -1} className={cx(segmentButtonClass, 'min-h-11 gap-2 px-3 py-2 text-sm sm:px-4')} onClick={() => progress.save({ mode: item.id })} onKeyDown={event => { if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return; event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? modes.length - 1 : (position + (event.key === 'ArrowRight' ? 1 : modes.length - 1)) % modes.length; progress.save({ mode: modes[next].id }); document.getElementById(`listening-mode-${modes[next].id}`)?.focus({ preventScroll: true }); }}><item.icon size={16} aria-hidden="true" /><span className="sm:hidden">{item.id === 'dictation' ? t('Chép câu', 'Dictation') : item.name}</span><span className="hidden sm:inline">{item.name}</span></button>)}</SegmentedControl><Button size="xs" pressed={showSentences} onClick={() => setShowSentences(value => !value)}><Keyboard size={15} />{t('Chọn câu', 'Choose sentence')}</Button></div>
      {showSentences && <div className="flex max-h-32 flex-wrap gap-2 overflow-y-auto rounded-control border border-line bg-surface p-3" role="group" aria-label={t('Danh sách câu', 'Sentence list')}>{lesson.segments.map((item, position) => <Button key={item.id} size="xs" pressed={position === index} onClick={() => move(position)} aria-label={t(`Câu ${position + 1}`, `Sentence ${position + 1}`)}>{position + 1}</Button>)}</div>}
      <div className="grid gap-2"><div className="flex justify-between text-sm"><strong>{t(`Câu ${index + 1} / ${lesson.segments.length}`, `Sentence ${index + 1} / ${lesson.segments.length}`)}</strong><span className="text-ink-muted">{t('Một câu mỗi lần, chắc từng chút một', 'One sentence at a time')}</span></div><ProgressBar value={index + 1} max={lesson.segments.length} aria-label={t('Vị trí trong bài nghe', 'Listening position')} /></div>
      <StableContent><section role="tabpanel" id="listening-workspace-panel" aria-labelledby={`listening-mode-${selectedMode}`}><ListeningSentence key={`${segment.id}:${selectedMode}`} lesson={lesson} segment={segment} mode={selectedMode} reload={reload} en={en} /></section></StableContent>
      <div className="flex items-center justify-between gap-3 border-t border-line pt-4"><Button size="sm" disabled={index === 0} onClick={() => move(index - 1)}><ChevronLeft size={16} aria-hidden="true" /><span>{t('Câu trước', 'Previous')}</span></Button>{index < lesson.segments.length - 1 ? <Button size="sm" variant="primary" onClick={() => move(index + 1)}>{t('Câu tiếp', 'Next sentence')}<ChevronRight size={16} aria-hidden="true" /></Button> : <Button size="sm" variant="primary" onClick={() => { progress.save({ completed: true }); setFinishing(true); }}><Check size={16} aria-hidden="true" />{t('Hoàn thành bài', 'Finish lesson')}</Button>}</div>
    </>}
  </div>;
}
function ListeningSentence({ lesson, segment, mode, reload, en }: { lesson: ListeningDetail; segment: ListeningSegment; mode: ListeningMode; reload: () => void; en: boolean }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const { user } = useProgress();
  const audio = useRef<HTMLAudioElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const [reference, setReference] = useState<ListeningReference | null>(null);
  const [result, setResult] = useState<ListeningCheck | null>(null);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [showTranscript, setShowTranscript] = useState(mode === 'shadow');
  const abort = useRef<AbortController | null>(null);
  const takeDuration = useAttemptDuration(`${user?.id ?? 'guest'}:${segment.id}:${mode}`, mode === 'dictation' && !busy && !reference);
  const endpoint = `${listeningLessonPath(lesson.id)}/segments/${encodeURIComponent(segment.id)}`;
  useEffect(() => () => abort.current?.abort(), []);
  async function reveal() {
    abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    setBusy(true); setError(null);
    try { const value = await listeningRequest<ListeningReference>(`${endpoint}/reveal`, { method: 'POST', body: { contentVersion: lesson.contentVersion }, signal: controller.signal }); if (!controller.signal.aborted) { setReference(value); setShowTranscript(true); } }
    catch (cause) { if (!controller.signal.aborted) setError(cause as Error); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  useEffect(() => { if (mode === 'shadow') void reveal(); }, []);
  async function check() {
    if (!answer.trim() || busy) return;
    abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    setBusy(true); setError(null);
    try { const value = await listeningRequest<ListeningCheck>(`${endpoint}/check`, { private: Boolean(user), method: 'POST', body: { contentVersion: lesson.contentVersion, answer, durationMs: takeDuration() }, signal: controller.signal }); if (!controller.signal.aborted) { setResult(value); setReference(value); } }
    catch (cause) { if (!controller.signal.aborted) setError(cause as Error); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
    <ListeningAudio segment={segment} audioRef={audio} en={en} />
    <Card padding="md" className="flex min-h-[26rem] min-w-0 flex-col gap-4 sm:p-6">
      <div><p className="mb-2 mt-0 text-xs font-bold uppercase tracking-wide text-link">{mode === 'dictation' ? 'Dictation' : mode === 'shadow' ? 'Shadowing' : t('Nghe hiểu', 'Listening')}</p><h2 className="m-0 text-xl font-bold">{mode === 'dictation' ? t('Bạn nghe được gì?', 'What did you hear?') : mode === 'shadow' ? t('Nghe nhịp. Nói theo.', 'Hear the rhythm. Speak along.') : t('Nghe trước, đọc sau', 'Listen first, read afterwards')}</h2><p className="mb-0 mt-2 text-learning text-ink-muted">{mode === 'dictation' ? t('Nghe audio rồi viết lại câu bằng tiếng Anh.', 'Play the sentence and write it in English.') : mode === 'shadow' ? t('Nghe mẫu vài lần, chú ý nhịp và trọng âm rồi thử nói theo.', 'Listen a few times, notice the rhythm and stress, then speak along.') : t('Thử hiểu ý chính. Nếu chưa rõ, nghe lại hoặc giảm tốc độ rồi mới mở câu.', 'Try to catch the meaning. Replay or slow it down before revealing the sentence.')}</p></div>
      {mode === 'dictation' ? <form className="grid flex-1 content-start gap-3" onSubmit={event => { event.preventDefault(); void check(); }}>
        <label htmlFor={id} className="text-sm font-semibold">{t('Câu bạn nghe được', 'Your transcription')}</label>
        <textarea ref={input} id={id} lang="en" autoComplete="off" spellCheck={false} rows={3} maxLength={2000} value={answer} readOnly={!!reference} onChange={event => setAnswer(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (!reference) void check(); } }} placeholder={t('Viết câu tiếng Anh tại đây…', 'Write the English sentence here…')} className="min-h-28 w-full min-w-0 resize-y rounded-control border border-edge bg-surface px-4 py-3 text-lg leading-relaxed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link read-only:bg-surface-muted" />
        <div className="flex flex-wrap items-center justify-between gap-2">{reference ? <Button size="sm" onClick={() => { setReference(null); setResult(null); setError(null); requestAnimationFrame(() => input.current?.focus({ preventScroll: true })); }}><RotateCcw size={15} />{t('Thử lại', 'Try again')}</Button> : <Button variant="ghost" size="sm" disabled={busy} onClick={() => void reveal()}>{t('Xem đáp án', 'Reveal answer')}</Button>}<Button type="submit" size="sm" variant="primary" disabled={busy || !!reference || !answer.trim()}>{busy ? t('Đang kiểm tra…', 'Checking…') : t('Kiểm tra', 'Check')}<Check size={16} /></Button></div>
        <div className={`min-h-44 rounded-control border p-4 ${result?.correct ? 'border-success/40 bg-success/10' : 'border-line bg-surface-muted'}`} role="status" aria-live="polite">
          {reference ? <><strong className="text-sm">{result ? result.correct ? t('Chính xác, bạn nghe tốt lắm!', 'Correct, well heard!') : t('Cùng nghe và đối chiếu lại', 'Listen and compare again') : t('Câu tham khảo', 'Reference sentence')}</strong><p className="mb-2 mt-2 text-prompt font-semibold" lang="en">{reference.referenceText}</p>{result && !result.correct && <><p className="mb-1 mt-2 text-xs text-ink-muted">{t('Từ gạch ngang: bạn đã gõ · Từ gạch dưới: cần bổ sung', 'Struck out: your words · Underlined: words to add')}</p><p className="m-0 flex flex-wrap gap-x-1.5 gap-y-1 text-learning" lang="en">{result.tokens.map((token, position) => <span key={position}>{token.operation !== 'equal' && token.actual && <del className="mr-1 text-danger">{token.actual}</del>}{token.expected && <span className={token.operation === 'equal' ? '' : 'font-semibold text-link underline underline-offset-4'}>{token.expected}</span>}</span>)}</p></>}<p className="mb-0 mt-2 text-learning text-ink-muted" lang="vi">{reference.translation}</p></> : <><strong className="text-sm">{t('Tự nghe trước khi xem câu', 'Listen before revealing')}</strong><p className="mb-0 mt-2 text-sm text-ink-muted">{t('Bạn có thể lặp lại bao nhiêu lần tùy thích. Khi kiểm tra, dấu câu và chữ hoa không ảnh hưởng kết quả.', 'Replay as often as you like. Capitalisation and punctuation do not affect the check.')}</p></>}
        </div>
      </form> : <>
        {!reference ? <Button variant="secondary" className="justify-self-start self-start" disabled={busy} onClick={() => void reveal()}>{busy ? t('Đang mở câu…', 'Loading sentence…') : t('Mở câu tiếng Anh', 'Reveal English sentence')}</Button> : <div className="grid gap-3 rounded-control border border-line bg-surface-muted p-4">
          <div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t('Câu tiếng Anh', 'English sentence')}</span><button type="button" className="text-xs font-semibold text-link underline" onClick={() => setShowTranscript(value => !value)}>{showTranscript ? t('Ẩn câu', 'Hide') : t('Hiện câu', 'Show')}</button></div>
          <p className={`m-0 min-h-14 text-xl font-semibold leading-relaxed ${showTranscript ? '' : 'invisible'}`} aria-hidden={!showTranscript} lang="en">{reference.referenceText}</p>
          <button type="button" className="justify-self-start text-sm font-semibold text-link underline underline-offset-4" aria-expanded={showTranslation} onClick={() => setShowTranslation(value => !value)}>{showTranslation ? t('Ẩn nghĩa tiếng Việt', 'Hide Vietnamese meaning') : t('Xem nghĩa tiếng Việt', 'Show Vietnamese meaning')}</button>
          <p className={`m-0 min-h-10 text-learning text-ink-muted ${showTranslation ? '' : 'invisible'}`} aria-hidden={!showTranslation} lang="vi">{reference.translation}</p>
        </div>}
        {mode === 'shadow' ? <ListeningRecorder beforeRecord={() => audio.current?.pause()} en={en} /> : <div className="mt-auto rounded-control bg-accent/35 p-4 text-learning text-ink-muted">{t('Đã hiểu câu? Thử chuyển sang Chép chính tả để tự kiểm tra, hoặc Nói theo để luyện nhịp và trọng âm.', 'Understood the sentence? Try Dictation to check your listening, or Shadowing to practise rhythm and stress.')}</div>}
      </>}
      {error && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-danger"><span>{error instanceof ApiError && error.status === 409 ? t('Nội dung bài đã thay đổi. Hãy tải lại bài để tiếp tục.', 'This lesson has changed. Reload it to continue.') : t('Chưa tải được câu. Hãy thử lại.', 'Unable to load the sentence. Please try again.')}</span><Button size="xs" onClick={() => error instanceof ApiError && error.status === 409 ? reload() : mode === 'dictation' && answer.trim() && !reference ? void check() : void reveal()}>{t('Thử lại', 'Retry')}</Button></div>}
    </Card>
  </div>;
}
