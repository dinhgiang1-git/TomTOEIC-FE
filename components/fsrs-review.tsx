'use client';

import Link from 'next/link';
import { Check, ChevronRight, RefreshCw, RotateCcw } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ApiError, toWord } from '../lib/vocabulary-api';
import { formatReviewInterval, loadReviewQueue, submitReview, type ReviewQueue, type ReviewRating, type ReviewSubmission } from '../lib/review-api';
import { loadLeaderboard } from '../lib/leaderboard-api';
import { ignoreStudyShortcut, isStudyControl, isStudyTextInput, studyOverlayOpen } from '../lib/study-keyboard';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { SpeakButton, stopPronunciation } from './speak-button';
import { ReviewFlashcard } from './study/review-flashcard';
import { useAttemptDuration } from './study/use-attempt-duration';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { EmptyState } from './ui/empty-state';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';

const ratings = [1, 2, 3, 4] as const;
const ratingLabels = { 1: ['Chưa nhớ', 'Again'], 2: ['Khó', 'Hard'], 3: ['Nhớ được', 'Good'], 4: ['Dễ', 'Easy'] } as const;
type PendingReview = { wordId: string; input: ReviewSubmission };

export function FsrsReview() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const signIn = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => en ? english : vi;
  return <PageContainer as="section" className="@container max-w-[64rem] py-[clamp(0.8rem,3vw,2.25rem)]">
    <nav aria-label={t('Điều hướng phân cấp', 'Breadcrumb')} className="mb-4 flex flex-wrap items-center gap-1.5 text-ui text-ink-muted"><Link href="/so-tay-tu-vung/bo-tu/" className="text-link underline underline-offset-4">{t('Bộ từ vựng', 'Vocabulary sets')}</Link><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{t('Ôn tập', 'Review')}</span></nav>
    <div className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-card">
    <header className="border-b border-line px-4 py-5 sm:px-6 sm:py-6"><p className="mb-1.5 mt-0 text-caption font-semibold text-link">{t('Sổ tay từ vựng', 'Vocabulary notebook')}</p><h1 className="m-0 text-page font-bold">{t('Ôn tập', 'Review')}</h1><p className="mb-0 mt-2 text-ui text-ink-muted">{t('Nhớ lại từng từ, rồi chọn mức nhớ để hẹn lần ôn tiếp theo.', 'Recall each word, then rate your recall to schedule the next review.')}</p></header>
    <div className="px-4 py-5 sm:px-6 sm:py-6">
    {!ready ? <p className="min-h-80" role="status">{t('Đang tải tài khoản…', 'Loading account…')}</p> : !user ? <EmptyState title={t('Giữ nhịp ôn cho riêng bạn', 'Your personal review schedule')} description={t('Đăng nhập để ôn các từ đến hạn và lưu lịch học trên tài khoản.', 'Sign in to review due words and save your schedule on your account.')} action={<Button variant="primary" onClick={signIn}>{t('Đăng nhập', 'Sign in')}</Button>}><Link href="/so-tay-tu-vung/bo-tu/" className="mt-4 block text-ui text-link underline underline-offset-4">{t('Tiếp tục học bộ từ', 'Continue practising vocabulary')}</Link></EmptyState> : <ReviewSession key={user.id} userId={user.id} en={en} />}
    </div></div>
  </PageContainer>;
}
function ReviewSession({ userId, en }: { userId: string; en: boolean }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const [revision, setRevision] = useState(0);
  const [queue, setQueue] = useState<ReviewQueue | null>(null);
  const [batchSize, setBatchSize] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [reviewedWords, setReviewedWords] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [pending, setPending] = useState<PendingReview | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<'network' | 'changed' | null>(null);
  const locked = useRef(false);
  const request = useRef<AbortController | null>(null);
  const flashcard = useRef<HTMLButtonElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const [workspaceHeight, setWorkspaceHeight] = useState<number>();
  const card = queue?.items[0];
  const takeDuration = useAttemptDuration(`${userId}:${card?.id ?? ''}:${card?.revision ?? ''}`, Boolean(card) && !busy && !pending);
  useEffect(() => {
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    locked.current = false;
    setLoading(true); setLoadError(false); setQueue(null); setPending(null); setSendError(null); setBusy(false);
    setReviewed(0); setReviewedWords(new Set()); setRevealed(false);
    loadReviewQueue(controller.signal).then(value => {
      if (!controller.signal.aborted) { setQueue(value); setBatchSize(value.items.length); }
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [userId, revision]);
  useEffect(() => () => { request.current?.abort(); stopPronunciation(); }, []);
  useEffect(() => {
    stopPronunciation();
    if (card && !document.hidden && !studyOverlayOpen() && !document.activeElement?.closest('[role="dialog"]')) flashcard.current?.focus({ preventScroll: true });
  }, [card?.id, card?.revision]);

  useLayoutEffect(() => {
    const element = workspace.current;
    if (!element) return;
    const measure = () => { const height = element.getBoundingClientRect().height; if (height > 0) setWorkspaceHeight(height); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [Boolean(card)]);

  async function send(value: PendingReview) {
    if (locked.current) return;
    locked.current = true;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true); setSendError(null);
    stopPronunciation();
    try {
      await submitReview(value.wordId, value.input, controller.signal);
      if (controller.signal.aborted) return;
      setReviewed(count => count + 1);
      setReviewedWords(words => new Set([...words, value.wordId]));
      setQueue(current => current ? { ...current, items: current.items.slice(1) } : current);
      setRevealed(false); setPending(null);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && (error.status === 409 || error.status === 404)) { setSendError('changed'); setPending(null); }
      else setSendError('network');
    } finally {
      if (!controller.signal.aborted) { locked.current = false; setBusy(false); }
    }
  }
  function rate(rating: ReviewRating) {
    if (!card || !revealed || pending || busy || loading || sendError === 'changed' || locked.current) return;
    const value: PendingReview = { wordId: card.wordId, input: { rating, durationMs: takeDuration(), requestId: crypto.randomUUID(), expectedRevision: card.revision } };
    setPending(value);
    void send(value);
  }
  function flip() { if (!busy && !pending && sendError !== 'changed') setRevealed(value => !value); }
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (!card || loading || ignoreStudyShortcut(event) || isStudyTextInput(event.target)) return;
      if (event.target instanceof HTMLElement && event.target.closest('[role="dialog"]')) return;
      const onCard = event.target instanceof HTMLElement && Boolean(event.target.closest('[data-review-flashcard]'));
      const onRating = event.target instanceof HTMLElement && Boolean(event.target.closest('[data-review-rating]'));
      if (isStudyControl(event.target) && !onCard && !onRating) return;
      if (event.code === 'Space' && !onRating) { event.preventDefault(); flip(); }
      else if (/^[1-4]$/.test(event.key)) { event.preventDefault(); rate(Number(event.key) as ReviewRating); }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });
  const reload = () => setRevision(value => value + 1);
  return <div className="grid gap-4">
    {queue && <div className="flex flex-wrap justify-between gap-2 text-ui text-ink-muted"><span>{t('Đến hạn đầu phiên', 'Due at session start')}: {queue.dueCount}</span><span>{t('Đã ôn hôm nay', 'Words reviewed today')}: {queue.reviewedToday}</span></div>}
    {batchSize > 0 && <div className="grid gap-2"><div className="flex justify-between gap-3 text-ui"><strong>{t('Phiên ôn này', 'This session')}</strong><span className="tabular-nums">{reviewed} / {batchSize}</span></div><ProgressBar value={reviewed} max={batchSize} aria-label={t('Tiến độ phiên ôn', 'Review session progress')} /></div>}
    {loading || loadError ? <Card style={{ minHeight: workspaceHeight }} className="grid min-h-[36rem] content-center justify-items-center gap-4 text-center"><p role={loadError ? 'alert' : 'status'} className="m-0 text-ui text-ink-muted">{loadError ? t('Chưa tải được lịch ôn. Bạn thử lại nhé.', 'Your review schedule could not load. Please try again.') : t('Đang lấy những từ đến hạn…', 'Loading due words…')}</p>{loadError && <Button onClick={reload}><RefreshCw size={16} aria-hidden="true" />{t('Thử lại', 'Try again')}</Button>}</Card>
      : !card ? reviewed > 0 ? <ReviewComplete key={revision} words={reviewedWords.size} attempts={reviewed} en={en} onContinue={reload} minHeight={workspaceHeight} />
        : <Card style={{ minHeight: workspaceHeight }} className="grid min-h-[30rem] content-center justify-items-center gap-4 text-center"><Check size={28} className="text-link" aria-hidden="true" /><h2 className="m-0 text-section font-bold">{t('Chưa có từ đến hạn', 'No words due right now')}</h2><p className="m-0 max-w-prose text-learning text-ink-muted">{queue?.nextDueAt ? t('Lần ôn gần nhất tiếp theo: ', 'Next review due: ') + dueDate(queue.nextDueAt, en) : t('Học một bộ từ hoặc đánh dấu từ đã học để tạo lịch ôn riêng.', 'Practise a vocabulary set or mark learned words to build your review schedule.')}</p><Link href="/so-tay-tu-vung/bo-tu/" className="min-h-11 text-ui text-link underline underline-offset-4">{t('Chọn bộ từ để học', 'Choose vocabulary to learn')}</Link><Button size="sm" variant="ghost" onClick={reload}>{t('Kiểm tra lại lịch ôn', 'Check schedule again')}</Button></Card>
      : <div ref={workspace} data-review-workspace className="grid gap-3">
        <div key={`${card.id}:${card.revision}`} className="grammar-answer-compare overflow-hidden rounded-2xl border border-edge bg-surface shadow-card">
          <div className="relative">
            <div className="absolute right-3 top-3 z-[1] sm:right-4 sm:top-4"><SpeakButton key={card.wordId} text={card.word.term} audio={card.word.audio} iconOnly label={t('Nghe phát âm', 'Listen to pronunciation')} /></div>
            <ReviewFlashcard ref={flashcard} word={toWord(card.word)} revealed={revealed} onFlip={flip} disabled={busy || Boolean(pending) || sendError === 'changed'} en={en} />
            {sendError && <div className="grammar-answer-compare absolute inset-x-4 bottom-4 z-[2] grid max-h-[75%] gap-3 overflow-y-auto rounded-control border border-warning bg-surface p-4 shadow-card" role="alert">
              <p className="m-0 text-ui">{sendError === 'changed' ? t('Lịch ôn đã thay đổi. Tải lại rồi chọn lại mức nhớ nhé.', 'Your schedule changed. Reload, then rate your recall again.') : t('Chưa lưu được lượt ôn. Bạn có thể gửi lại, lịch sẽ không bị ghi trùng.', 'This review was not confirmed. Retrying will not record it twice.')}</p>
              <div className="flex flex-wrap gap-2">{sendError === 'network' && pending && <Button size="sm" disabled={busy} onClick={() => void send(pending)}>{t('Thử lưu lại', 'Retry saving')}</Button>}<Button size="sm" variant="ghost" disabled={busy} onClick={reload}>{t('Tải lại lịch ôn', 'Reload schedule')}</Button></div>
            </div>}
          </div>
          <div className="grid gap-4 border-t border-line bg-surface px-4 py-4 sm:px-5">
            <div className="grid h-20 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:h-12"><p className="m-0 text-ui font-semibold">{revealed ? t('Bạn nhớ từ này đến đâu?', 'How well did you recall it?') : t('Thử nhớ nghĩa trước khi lật thẻ.', 'Recall the meaning before flipping.')}</p><Button size="sm" variant={revealed ? 'ghost' : 'primary'} onClick={flip} disabled={busy || Boolean(pending) || sendError === 'changed'}><RotateCcw size={15} aria-hidden="true" />{revealed ? t('Mặt trước', 'Show front') : t('Lật thẻ', 'Flip card')}<kbd className="ml-1 hidden rounded border border-current/30 px-1.5 py-0.5 font-inherit text-caption sm:inline">Space</kbd></Button></div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{ratings.map(rating => {
              const preview = card.nextIntervals.find(item => item.rating === rating);
              return <Button key={rating} data-review-rating aria-keyshortcuts={String(rating)} variant={rating === 3 ? 'primary' : 'secondary'} disabled={!revealed || busy || Boolean(pending) || sendError === 'changed'} onClick={() => rate(rating)} className="min-h-[4.75rem] px-3 py-3"><span className="flex w-full flex-col gap-1.5"><span className="flex items-center justify-between gap-2"><span className="text-ui font-semibold">{ratingLabels[rating][en ? 1 : 0]}</span><kbd aria-hidden="true" className="hidden min-w-5 rounded border border-current/25 px-1 font-inherit text-caption font-normal sm:inline">{rating}</kbd></span><span className="block text-left text-caption font-normal opacity-85">{preview ? formatReviewInterval(preview.intervalSeconds, en) : '—'}</span></span></Button>;
            })}</div>
          </div>
        </div>
        <p className="m-0 h-12 overflow-y-auto text-center text-caption text-ink-muted sm:h-6" role="status" aria-live="polite">{busy ? t('Đang lưu lịch ôn…', 'Saving your schedule…') : t('Space để lật thẻ · 1–4 để chọn mức nhớ', 'Space to flip · 1–4 to rate your recall')}</p>
      </div>}
    <details className="border-l-2 border-warning bg-warning/10 px-4 py-3 text-caption text-ink-muted"><summary className="cursor-pointer font-semibold">{t('Về lịch ôn của bạn', 'About your review schedule')}</summary><p className="mb-0 mt-2 max-w-prose leading-relaxed">{t('Lịch ôn thay đổi theo mức nhớ bạn chọn. Tự đánh giá không cộng điểm hoặc nối chuỗi ngày học; các câu được máy chủ chấm đúng vẫn tính như trước.', 'Your recall rating adjusts the schedule. Self-ratings do not earn points or extend streaks; correctly graded answers still count as before.')}</p></details>
  </div>;
}
function dueDate(value: string, en: boolean) {
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
function ReviewComplete({ words, attempts, en, onContinue, minHeight }: { words: number; attempts: number; en: boolean; onContinue: () => void; minHeight?: number }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const [next, setNext] = useState<ReviewQueue | null>(null);
  const [streak, setStreak] = useState<number | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    loadReviewQueue(controller.signal, 1).then(value => { if (!controller.signal.aborted) setNext(value); }).catch(() => { if (!controller.signal.aborted) setUnavailable(true); });
    loadLeaderboard('streak', true, controller.signal).then(value => { if (!controller.signal.aborted && value.self) setStreak(value.self.currentStreak); }).catch(() => {});
    return () => controller.abort();
  }, []);
  return <Card style={{ minHeight }} className="grammar-answer-compare grid min-h-[36rem] content-center justify-items-center gap-4 text-center">
    <Check size={30} className="text-link" aria-hidden="true" /><h2 className="m-0 text-section font-bold">{t('Đã xong phiên ôn này', 'This session is complete')}</h2>
    <p className="m-0 text-learning">{t(`Đã lưu ${attempts} lượt ôn cho ${words} từ.`, `Saved ${attempts} reviews across ${words} words.`)}</p>
    <p className="m-0 min-h-7 text-ui text-ink-muted">{streak !== null && t(`Chuỗi học hiện tại: ${streak} ngày.`, `Current learning streak: ${streak} days.`)}</p>
    <p className="m-0 min-h-14 max-w-prose text-ui text-ink-muted" role="status">{next ? next.dueCount > 0 ? t(`Còn ${next.dueCount} từ đến hạn. Bạn có thể bắt đầu phiên tiếp theo.`, `${next.dueCount} words are still due. Start another session when you are ready.`) : next.nextDueAt ? t('Lần ôn tiếp theo: ', 'Next review: ') + dueDate(next.nextDueAt, en) : t('Hiện đã hết từ đến hạn.', 'No more words are due right now.') : unavailable ? t('Chưa cập nhật được số từ còn lại. Bạn có thể kiểm tra lại.', 'The remaining count could not refresh. You can check again.') : t('Đang cập nhật lịch ôn…', 'Updating your schedule…')}</p>
    <Button variant="primary" onClick={onContinue}>{next?.dueCount ? t('Ôn lượt tiếp theo', 'Start another session') : t('Kiểm tra lại lịch ôn', 'Check schedule')}</Button><Link href="/so-tay-tu-vung/bo-tu/" className="min-h-11 text-ui text-link underline underline-offset-4">{t('Về bộ từ', 'Back to vocabulary')}</Link>
  </Card>;
}
