'use client';

import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Award, CheckCircle2, Clock3, Lightbulb, RotateCcw, Save, Sparkles } from 'lucide-react';
import { loadWritingAttempt, saveWriting, startWriting, submitWriting, writingTypeLabel, type WritingAttempt, type WritingGradingResult } from '../lib/writing-api';
import { createWritingSession } from '../lib/writing-session';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { WritingEditor } from './study/writing-editor';
import { useServerDeadline } from './study/use-server-deadline';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { WritingRoomSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';
import { usePageTitle } from './ui-text';
type Session = ReturnType<typeof createWritingSession>;

export function WritingPractice() {
  const id = useSearchParams().get('attempt'); const { user, ready } = useProgress(); const { preferences } = usePreferences(); const en = preferences.language === 'en'; const login = useAuthModal();
  usePageTitle(en ? 'Writing practice' : 'Luyện viết');
  return <PageContainer className="grid gap-4 py-4"><Link href="/luyen-viet/" className="text-ui text-link underline underline-offset-4">{en ? 'Back to writing' : 'Về danh sách bài viết'}</Link>
    {!ready ? <WritingRoomSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} /> : !user ? <Card><p>{en ? 'Sign in to open your writing.' : 'Đăng nhập để mở bài viết của bạn.'}</p><Button onClick={login}>{en ? 'Sign in' : 'Đăng nhập'}</Button></Card> : !id ? <Card><p>{en ? 'Choose a writing task to begin.' : 'Chọn một bài viết để bắt đầu.'}</p></Card> : <WritingLoader key={user.id + ':' + id} id={id} en={en} />}
  </PageContainer>;
}
function WritingLoader({ id, en }: { id: string; en: boolean }) {
  const [session, setSession] = useState<Session | null>(null); const [error, setError] = useState(false); const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); let current: Session | null = null; setSession(null); setError(false);
    loadWritingAttempt(id, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      current = createWritingSession(value, { save: saveWriting, submit: submitWriting }, () => crypto.randomUUID()); setSession(current);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => { controller.abort(); current?.dispose(); };
  }, [id, revision]);
  return <StableContent pending={!session && !error}>{session ? <WritingRoom key={revision} session={session} en={en} reload={() => setRevision(value => value + 1)} /> : !error ? <WritingRoomSkeleton label={en ? 'Loading your writing…' : 'Đang tải bài viết…'} /> : <Card className="grid min-h-[36rem] content-center justify-items-center gap-4"><p role={error ? 'alert' : 'status'}>{error ? en ? 'This attempt could not load. Check your account or try again.' : 'Chưa tải được bài viết. Hãy kiểm tra tài khoản hoặc thử lại.' : en ? 'Loading your writing…' : 'Đang tải bài viết…'}</p>{error && <Button onClick={() => setRevision(value => value + 1)}>{en ? 'Try again' : 'Thử lại'}</Button>}</Card>}</StableContent>;
}
function WritingRoom({ session, en, reload }: { session: Session; en: boolean; reload: () => void }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const router = useRouter();
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState); const { attempt } = state; const prompt = attempt.prompt;
  usePageTitle(prompt.title);
  const remaining = useServerDeadline(attempt.expiresAt, attempt.serverNow); const autoTried = useRef(false);
  const [confirm, setConfirm] = useState(false); const [reloadConfirm, setReloadConfirm] = useState(false); const [showCopy, setShowCopy] = useState(false);
  const [restarting, setRestarting] = useState(false); const [restartError, setRestartError] = useState(false);
  const restartReq = useRef<AbortController | null>(null);
  const expired = remaining === 0 || attempt.status === 'EXPIRED'; const submitted = attempt.status === 'SUBMITTED';
  const expiredEmpty = expired && !submitted && !state.text.trim() && !attempt.text.trim();
  const blocked = expired || submitted || state.submitting || state.pendingSubmit || state.error === 'conflict';
  useEffect(() => () => restartReq.current?.abort(), []);
  async function startFreshAttempt() {
    if (restarting) return;
    setRestarting(true); setRestartError(false);
    const controller = new AbortController(); restartReq.current = controller;
    try {
      const next = await startWriting(prompt.slug, crypto.randomUUID(), controller.signal);
      if (!controller.signal.aborted) router.replace('/luyen-viet/lam-bai/?attempt=' + encodeURIComponent(next.id));
    } catch { if (!controller.signal.aborted) setRestartError(true); }
    finally { if (!controller.signal.aborted) setRestarting(false); }
  }
  useEffect(() => {
    if (!state.dirty || state.error || state.submitting || expired || submitted) return;
    const timer = window.setTimeout(() => { void session.save().catch(() => {}); }, 1500);
    return () => window.clearTimeout(timer);
  }, [state.text, state.dirty, state.error, state.submitting, expired, submitted, session]);
  useEffect(() => {
    if (expired && !submitted && !state.submitting && !autoTried.current && (state.text.trim() || attempt.text.trim())) {
      autoTried.current = true; setConfirm(false); void session.submit(en ? 'en' : 'vi', true).catch(() => {});
    }
  }, [expired, submitted, state.submitting, state.text, attempt.text, en, session]);
  useEffect(() => {
    if (!state.dirty && !state.pendingSubmit && !state.saving && !state.submitting) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [state.dirty, state.pendingSubmit, state.saving, state.submitting]);
  const saveStatus = submitted ? t('Đã nộp bài viết', 'Writing submitted') : state.error ? t('Chưa xác nhận lưu. Bản viết hiện vẫn ở màn hình này.', 'Saving is unconfirmed. Your writing remains on this screen.') : state.saving ? t('Đang lưu bản nháp…', 'Saving draft…') : state.dirty ? t('Có thay đổi chưa lưu', 'Unsaved changes') : t('Bản nháp đã lưu', 'Draft saved');
  return <section className="sketch-surface overflow-hidden rounded-card border-2 border-edge bg-surface shadow-[3px_3px_0_var(--nh-shadow-color)] dark:border-edge/85">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-4 py-5 sm:px-6"><div><p className="m-0 text-caption font-semibold text-link">{writingTypeLabel(prompt.taskType, en)}</p><h1 className="mb-0 mt-1 text-page font-bold">{prompt.title}</h1></div><p className="m-0 flex items-center gap-2 rounded-control border border-line bg-surface-muted px-3 py-2 text-ui tabular-nums"><Clock3 size={17} aria-hidden="true" />{submitted ? t('Đã nộp', 'Submitted') : expired ? t('Đã hết giờ', 'Time ended') : Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0')}</p></header>
    <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <aside className="grid content-start gap-5"><section className="rounded-card border border-line bg-surface-muted/50 p-4"><h2 className="m-0 text-section font-bold">{t('Đề bài', 'Your task')}</h2><p className="mb-0 mt-3 whitespace-pre-wrap text-learning leading-relaxed">{prompt.instructions}</p>{prompt.imageUrl && <img src={prompt.imageUrl} alt={t('Ảnh của đề viết', 'Writing task photo')} className="mt-4 max-h-72 w-full rounded-control object-contain" />}</section>
      <details className="rounded-control border border-line p-4"><summary className="cursor-pointer text-ui font-semibold">{t('Tiêu chí cho bài viết', 'Writing criteria')}</summary><ul className="mb-0 mt-3 grid list-none gap-4 p-0">{prompt.rubric.map(item => <li key={item.key}><strong className="text-ui">{item.label} <span className="font-normal text-ink-muted">· {item.weight}%</span></strong><p className="mb-0 mt-1 whitespace-pre-wrap text-caption text-ink-muted">{item.description}</p></li>)}</ul></details>
      <p className="m-0 text-caption text-ink-muted">{t(`Độ dài gợi ý: ${prompt.minWords}–${prompt.maxWords} từ.`, `Target length: ${prompt.minWords}–${prompt.maxWords} words.`)}</p></aside>
      <div className="grid content-start gap-4"><WritingEditor value={state.text} onChange={session.edit} disabled={blocked} maxLength={10000} en={en} status={saveStatus} minWords={prompt.minWords} maxWords={prompt.maxWords} />
        <div className="grid min-h-[14rem] content-start gap-4">{submitted ? (attempt.job?.status === 'COMPLETED' && attempt.job.result ? <WritingResultCard result={attempt.job.result} en={en} restarting={restarting} onRestart={() => void startFreshAttempt()} /> : <WritingSaved attempt={attempt} en={en} restarting={restarting} onRestart={() => void startFreshAttempt()} />) : expiredEmpty ? (
          <div className="grid gap-3 rounded-control border border-warning/50 border-l-4 border-l-warning bg-warning/10 p-4" role="status">
            <h2 className="m-0 text-learning font-bold">{t('Lượt viết này đã hết giờ và chưa có nội dung', 'This attempt expired with no saved writing')}</h2>
            <p className="m-0 text-ui text-ink-muted">{t('Bạn có thể bắt đầu một lượt mới cho đề này bất cứ lúc nào.', 'You can start a fresh attempt for this prompt right away.')}</p>
            {restartError && <p role="alert" className="m-0 text-caption text-danger">{t('Chưa tạo được lượt viết mới. Hãy thử lại.', 'Could not start a new attempt. Please try again.')}</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={restarting} busy={restarting} onClick={() => void startFreshAttempt()}><RotateCcw size={16} aria-hidden="true" />{restarting ? t('Đang tạo lượt mới…', 'Starting new attempt…') : t('Bắt đầu lượt viết mới', 'Start new attempt')}</Button>
              <Link href="/luyen-viet/" className="inline-flex min-h-[var(--ctrl-h-md)] items-center px-2 text-ui text-link underline underline-offset-4">{t('Về danh sách bài viết', 'Back to writing')}</Link>
            </div>
          </div>
        ) : <>
          <div className="flex flex-wrap items-center justify-between gap-3"><Button disabled={blocked || state.saving || !state.dirty || Boolean(state.error)} onClick={() => { void session.save().catch(() => {}); }}><Save size={16} aria-hidden="true" />{t('Lưu bản nháp', 'Save draft')}</Button><Button variant="primary" disabled={state.submitting || (state.error === 'conflict' || state.error === 'validation') || state.pendingSubmit || expired || !state.text.trim()} busy={state.submitting} onClick={() => setConfirm(true)}>{state.submitting ? t('Đang chấm bài…', 'Grading response…') : t('Nộp bài & chấm điểm', 'Submit & grade')}</Button></div>
          <div className="min-h-28 overflow-y-auto rounded-control border border-line bg-surface-muted/40 px-4 py-3 text-ui text-ink-muted" aria-live="polite">
            {state.error ? <><p className="m-0">{state.error === 'validation' ? expired ? t('Không thể nộp: máy chủ chưa có bản nháp hợp lệ trước hạn. Bạn có thể sao chép bài đã viết và bắt đầu lượt mới.', 'Submission is unavailable: no valid draft was saved before the deadline. You can copy your writing and start a new attempt.') : t('Bản viết chưa được máy chủ chấp nhận. Hãy giữ lại nội dung và kiểm tra trước khi sửa hoặc tải lại.', 'The response was not accepted. Keep your text and check it before editing or reloading.') : state.error === 'conflict' ? t('Bài đã thay đổi ở phiên khác hoặc không còn được sửa. Giữ bản viết hiện tại trước khi tải lại.', 'This attempt changed elsewhere or is no longer editable. Keep your current text before reloading.') : t('Chưa xác nhận thao tác. Thử lại sẽ dùng đúng yêu cầu vừa gửi.', 'The operation is unconfirmed. Retry will send the same request.')}</p><div className="mt-2 flex flex-wrap gap-2">{state.error === 'network' && <Button size="sm" onClick={() => { void (state.pendingSubmit || expired ? session.submit(en ? 'en' : 'vi', expired) : session.save()).catch(() => {}); }}>{t('Thử lại', 'Retry')}</Button>}<Button size="sm" onClick={() => setShowCopy(value => !value)}>{t('Giữ bản viết hiện tại', 'Keep current writing')}</Button>{state.error === 'validation' && expired ? <Button size="sm" variant="primary" disabled={restarting} onClick={() => void startFreshAttempt()}><RotateCcw size={15} aria-hidden="true" />{t('Bắt đầu lượt mới', 'Start new attempt')}</Button> : <Button size="sm" onClick={() => setReloadConfirm(true)}>{t('Tải lại từ máy chủ', 'Reload from server')}</Button>}</div></> : expired ? <p className="m-0">{t('Đã hết thời gian. Hệ thống đang chấm bản nháp đã lưu trước hạn.', 'Time has ended. Grading the draft saved before the deadline.')}</p> : <p className="m-0">{t('Bài viết được tự động lưu bản nháp. Khi nộp bài, hệ thống chấm điểm TOEIC Writing (0–200), ước lượng CEFR và trả nhận xét chi tiết.', 'Drafts auto-save as you type. Submitting scores your writing on the TOEIC Writing (0–200) scale with CEFR level and detailed feedback.')}</p>}
          </div>
        </>}</div>
      </div>
    </div>
    <Dialog open={confirm} onClose={() => setConfirm(false)} ariaLabelledBy="submit-writing-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-6"><h2 id="submit-writing-title" className="m-0 pr-8 text-section font-bold">{t('Nộp bài viết để chấm điểm?', 'Submit writing for grading?')}</h2><p className="m-0 text-ui text-ink-muted">{t('Sau khi nộp, bài viết sẽ chuyển sang chế độ chỉ đọc và được chấm điểm theo thang TOEIC Writing (0–200) cùng 4 tiêu chí.', 'Once submitted, your writing becomes read-only and is scored on the TOEIC Writing (0–200) scale across 4 rubric criteria.')}</p><Button variant="primary" onClick={() => { setConfirm(false); void session.submit(en ? 'en' : 'vi', expired).catch(() => {}); }}>{t('Xác nhận nộp bài', 'Confirm submission')}</Button></div></Dialog>
    <Dialog open={showCopy} onClose={() => setShowCopy(false)} ariaLabelledBy="copy-writing-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-6"><h2 id="copy-writing-title" className="m-0 pr-8 text-section font-bold">{t('Giữ bản viết hiện tại', 'Keep current writing')}</h2><label className="grid gap-2 text-caption">{t('Sao chép và lưu riêng bản này trước khi tải lại', 'Copy and keep this text before reloading')}<textarea readOnly value={state.text} onFocus={event => event.target.select()} className="h-64 w-full rounded-control border border-edge bg-surface p-3 text-ui text-ink" /></label></div></Dialog>
    <Dialog open={reloadConfirm} onClose={() => setReloadConfirm(false)} ariaLabelledBy="reload-writing-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-6"><h2 id="reload-writing-title" className="m-0 pr-8 text-section font-bold">{t('Thay bằng bản đã lưu trên máy chủ?', 'Replace with the saved server copy?')}</h2><p className="m-0 text-ui text-ink-muted">{t('Phần chưa lưu ở màn hình này sẽ bị thay thế. Hãy sao chép riêng nếu cần giữ lại.', 'Unsaved text on this screen will be replaced. Copy it first if you need to keep it.')}</p><Button onClick={reload}>{t('Đã giữ bản viết, tải lại', 'I kept my text — reload')}</Button></div></Dialog>
  </section>;
}
function WritingResultCard({ result, en, restarting, onRestart }: { result: WritingGradingResult; en: boolean; restarting: boolean; onRestart: () => void }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const wordBadgeLabel = result.wordCountStatus === 'UNDER'
    ? t('Dưới mức tối thiểu', 'Below minimum')
    : result.wordCountStatus === 'OVER'
      ? t('Vượt mức tối đa', 'Above maximum')
      : t('Đạt chuẩn độ dài', 'Within target range');
  const wordBadgeTone = result.wordCountStatus === 'IN_RANGE' ? 'success' : result.wordCountStatus === 'OVER' ? 'danger' : 'neutral';
  return <section aria-labelledby="writing-result-heading" className="grid gap-5 rounded-card border border-edge/25 bg-accent/25 p-[clamp(1.15rem,3vw,1.85rem)] dark:border-edge/35">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent" size="md"><Award size={14} aria-hidden="true" />CEFR {result.cefrLevel}</Badge>
          <Badge tone={result.gradingMode === 'ai' ? 'success' : 'neutral'} size="md">{result.gradingMode === 'ai' ? 'AI' : 'Heuristic'}</Badge>
          <Badge tone={wordBadgeTone} size="md">{result.wordCount} {t('từ', 'words')} · {wordBadgeLabel}</Badge>
          {result.pointsAwarded > 0 && <Badge tone="success" size="md">+{result.pointsAwarded} {t('điểm', 'pts')}</Badge>}
        </div>
        <h2 id="writing-result-heading" className="m-0 text-section font-bold">{t('Kết quả chấm bài viết', 'Writing evaluation')}</h2>
      </div>
      <div className="rounded-control border-2 border-edge bg-surface px-5 py-3 text-center shadow-card">
        <p className="m-0 text-caption text-ink-muted">TOEIC Writing</p>
        <p className="m-0 text-[2.25rem] font-bold leading-none text-link tabular-nums">{result.overallScore}<span className="text-ui font-normal text-ink-muted">/200</span></p>
      </div>
    </header>
    <div className="grid gap-3 sm:grid-cols-2">
      {[
        { label: t('Hoàn thành yêu cầu (Task)', 'Task completion'), value: result.taskScore },
        { label: t('Ngữ pháp (Grammar)', 'Grammar'), value: result.grammarScore },
        { label: t('Từ vựng (Vocabulary)', 'Vocabulary'), value: result.vocabularyScore },
        { label: t('Bố cục & mạch lạc (Organization)', 'Organization'), value: result.organizationScore },
      ].map(metric => (
        <div key={metric.label} className="rounded-control border border-line bg-surface p-3.5">
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="text-caption font-semibold">{metric.label}</span>
            <strong className="text-ui tabular-nums">{metric.value}/100</strong>
          </div>
          <ProgressBar value={metric.value} max={100} aria-label={metric.label} />
        </div>
      ))}
    </div>
    {result.feedbackVi && (
      <div className="rounded-control border border-line bg-surface p-4">
        <h3 className="mb-1.5 mt-0 text-ui font-bold">{t('Nhận xét tổng quan', 'Overall feedback')}</h3>
        <p lang="vi" className="m-0 whitespace-pre-wrap text-base leading-relaxed text-ink">{result.feedbackVi}</p>
      </div>
    )}
    <div className="grid gap-4 sm:grid-cols-2">
      {result.strengthsVi.length > 0 && (
        <div className="rounded-control border border-success/40 bg-success/10 p-4">
          <h3 className="mb-2 mt-0 flex items-center gap-1.5 text-ui font-bold text-success"><CheckCircle2 size={17} aria-hidden="true" />{t('Điểm mạnh', 'Strengths')}</h3>
          <ul lang="vi" className="m-0 grid list-disc gap-1.5 pl-5 text-ui">{result.strengthsVi.map((item, idx) => <li key={idx}>{item}</li>)}</ul>
        </div>
      )}
      {result.improvementsVi.length > 0 && (
        <div className="rounded-control border border-line bg-warning/10 p-4">
          <h3 className="mb-2 mt-0 flex items-center gap-1.5 text-ui font-bold"><Lightbulb size={17} className="text-link" aria-hidden="true" />{t('Cần cải thiện', 'Areas to improve')}</h3>
          <ul lang="vi" className="m-0 grid list-disc gap-1.5 pl-5 text-ui">{result.improvementsVi.map((item, idx) => <li key={idx}>{item}</li>)}</ul>
        </div>
      )}
    </div>
    {result.improvedSample && (
      <div className="rounded-control border-2 border-edge bg-surface p-4">
        <h3 className="mb-1.5 mt-0 flex items-center gap-1.5 text-ui font-bold text-link"><Sparkles size={16} aria-hidden="true" />{t('Bài mẫu nâng cấp', 'Improved sample')}</h3>
        <p lang="en" className="m-0 whitespace-pre-wrap font-reading text-learning leading-relaxed text-ink">{result.improvedSample}</p>
      </div>
    )}
    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
      <Button variant="primary" disabled={restarting} busy={restarting} onClick={onRestart}><RotateCcw size={16} aria-hidden="true" />{restarting ? t('Đang mở lượt mới…', 'Starting new attempt…') : t('Viết lại đề này', 'Try this prompt again')}</Button>
      <Link href="/luyen-viet/" className="inline-flex min-h-[var(--ctrl-h-md)] items-center text-ui text-link underline underline-offset-4">{t('Về danh sách bài viết', 'Back to your writing')}</Link>
    </div>
  </section>;
}
function WritingSaved({ attempt, en, restarting, onRestart }: { attempt: WritingAttempt; en: boolean; restarting: boolean; onRestart: () => void }) {
  const t = (vi: string, english: string) => en ? english : vi;
  return <div className="grid min-h-36 content-start gap-3 rounded-control border border-line bg-accent/25 p-4" role="status">
    <strong className="text-section">{t('Đã lưu bài viết của bạn', 'Your writing is saved')}</strong>
    <p className="m-0 text-ui text-ink-muted">{attempt.job?.status === 'FAILED' ? t('Chưa hoàn tất chấm điểm cho lượt này. Bài viết vẫn được lưu trong lịch sử.', 'Grading did not finish for this attempt. Your writing is still saved in history.') : t('Bài viết đã được lưu trong lịch sử luyện tập của bạn.', 'Your response has been saved in your practice history.')}</p>
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" variant="secondary" disabled={restarting} busy={restarting} onClick={onRestart}><RotateCcw size={15} aria-hidden="true" />{t('Viết lượt mới', 'Start new attempt')}</Button>
      <Link href="/luyen-viet/" className="text-ui text-link underline underline-offset-4">{t('Về danh sách bài viết', 'Back to your writing')}</Link>
    </div>
  </div>;
}
