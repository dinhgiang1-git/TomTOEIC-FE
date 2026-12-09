'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Clock3, Save } from 'lucide-react';
import { loadWritingAttempt, saveWriting, submitWriting, writingTypeLabel, type WritingAttempt } from '../lib/writing-api';
import { createWritingSession } from '../lib/writing-session';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { WritingEditor } from './study/writing-editor';
import { useServerDeadline } from './study/use-server-deadline';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { PageContainer } from './ui/page-container';
type Session = ReturnType<typeof createWritingSession>;

export function WritingPractice() {
  const id = useSearchParams().get('attempt'); const { user, ready } = useProgress(); const { preferences } = usePreferences(); const en = preferences.language === 'en'; const login = useAuthModal();
  return <PageContainer className="grid max-w-[72rem] gap-4 py-4"><Link href="/luyen-viet/" className="text-ui text-link underline underline-offset-4">{en ? 'Back to writing' : 'Về danh sách bài viết'}</Link>
    {!ready ? <p role="status">{en ? 'Loading account…' : 'Đang tải tài khoản…'}</p> : !user ? <Card><p>{en ? 'Sign in to open your writing.' : 'Đăng nhập để mở bài viết của bạn.'}</p><Button onClick={login}>{en ? 'Sign in' : 'Đăng nhập'}</Button></Card> : !id ? <Card><p>{en ? 'Choose a writing task to begin.' : 'Chọn một bài viết để bắt đầu.'}</p></Card> : <WritingLoader key={user.id + ':' + id} id={id} en={en} />}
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
  return session ? <WritingRoom session={session} en={en} reload={() => setRevision(value => value + 1)} /> : <Card className="grid min-h-[36rem] content-center justify-items-center gap-4"><p role={error ? 'alert' : 'status'}>{error ? en ? 'This attempt could not load. Check your account or try again.' : 'Chưa tải được bài viết. Hãy kiểm tra tài khoản hoặc thử lại.' : en ? 'Loading your writing…' : 'Đang tải bài viết…'}</p>{error && <Button onClick={() => setRevision(value => value + 1)}>{en ? 'Try again' : 'Thử lại'}</Button>}</Card>;
}
function WritingRoom({ session, en, reload }: { session: Session; en: boolean; reload: () => void }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState); const { attempt } = state; const prompt = attempt.prompt;
  const remaining = useServerDeadline(attempt.expiresAt, attempt.serverNow); const autoTried = useRef(false);
  const [confirm, setConfirm] = useState(false); const [reloadConfirm, setReloadConfirm] = useState(false); const [showCopy, setShowCopy] = useState(false);
  const expired = remaining === 0 || attempt.status === 'EXPIRED'; const submitted = attempt.status === 'SUBMITTED';
  const blocked = expired || submitted || state.submitting || state.pendingSubmit || state.error === 'conflict';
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
  const saveStatus = submitted ? t('Đã lưu bài nộp', 'Submitted work saved') : state.error ? t('Chưa xác nhận lưu. Bản viết hiện vẫn ở màn hình này.', 'Saving is unconfirmed. Your writing remains on this screen.') : state.saving ? t('Đang lưu bản nháp…', 'Saving draft…') : state.dirty ? t('Có thay đổi chưa lưu', 'Unsaved changes') : t('Bản nháp đã lưu', 'Draft saved');
  return <section className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-card">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-4 py-5 sm:px-6"><div><p className="m-0 text-caption font-semibold text-link">{writingTypeLabel(prompt.taskType, en)}</p><h1 className="mb-0 mt-1 text-page font-bold">{prompt.title}</h1></div><p className="m-0 flex items-center gap-2 rounded-control border border-line bg-surface-muted px-3 py-2 text-ui tabular-nums"><Clock3 size={17} aria-hidden="true" />{submitted ? t('Đã nộp', 'Submitted') : expired ? t('Đã hết giờ', 'Time ended') : Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0')}</p></header>
    <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <aside className="grid content-start gap-5"><section className="rounded-card border border-line bg-surface-muted/50 p-4"><h2 className="m-0 text-section font-bold">{t('Đề bài', 'Your task')}</h2><p className="mb-0 mt-3 whitespace-pre-wrap text-learning leading-relaxed">{prompt.instructions}</p>{prompt.imageUrl && <img src={prompt.imageUrl} alt={t('Ảnh của đề viết', 'Writing task photo')} className="mt-4 max-h-72 w-full rounded-control object-contain" />}</section>
      <details className="rounded-control border border-line p-4"><summary className="cursor-pointer text-ui font-semibold">{t('Tiêu chí cho bài viết', 'Writing criteria')}</summary><ul className="mb-0 mt-3 grid list-none gap-4 p-0">{prompt.rubric.map(item => <li key={item.key}><strong className="text-ui">{item.label} <span className="font-normal text-ink-muted">· {item.weight}%</span></strong><p className="mb-0 mt-1 whitespace-pre-wrap text-caption text-ink-muted">{item.description}</p></li>)}</ul></details>
      <p className="m-0 text-caption text-ink-muted">{t(`Gợi ý ${prompt.minWords}–${prompt.maxWords} từ. Số từ giúp bạn canh độ dài, không phải điểm chấm.`, `Aim for ${prompt.minWords}–${prompt.maxWords} words. Word count is guidance, not a grade.`)}</p></aside>
      <div className="grid content-start gap-4"><WritingEditor value={state.text} onChange={session.edit} disabled={blocked} maxLength={10000} en={en} status={saveStatus} />
        <div className="grid min-h-[18rem] content-start gap-4 sm:min-h-[14rem]">{submitted ? <WritingSaved attempt={attempt} en={en} /> : <>
          <div className="flex flex-wrap items-center justify-between gap-3"><Button disabled={blocked || state.saving || !state.dirty || Boolean(state.error)} onClick={() => { void session.save().catch(() => {}); }}><Save size={16} aria-hidden="true" />{t('Lưu bản nháp', 'Save draft')}</Button><Button variant="primary" disabled={state.submitting || (state.error === 'conflict' || state.error === 'validation') || state.pendingSubmit || expired || !state.text.trim()} onClick={() => setConfirm(true)}>{state.submitting ? t('Đang lưu bài…', 'Saving response…') : t('Nộp bài', 'Submit writing')}</Button></div>
          <div className="h-40 overflow-y-auto rounded-control sm:h-32 border border-line bg-surface-muted/40 px-4 py-3 text-ui text-ink-muted" aria-live="polite">
            {state.error ? <><p className="m-0">{state.error === 'validation' ? expired ? t('Không thể nộp: máy chủ chưa có bản nháp hợp lệ trước hạn. Bạn vẫn có thể sao chép phần đã viết ở đây.', 'Submission is unavailable: no valid draft was saved before the deadline. You can still copy your writing here.') : t('Bản viết chưa được máy chủ chấp nhận. Hãy giữ lại nội dung và kiểm tra trước khi sửa hoặc tải lại.', 'The response was not accepted. Keep your text and check it before editing or reloading.') : state.error === 'conflict' ? t('Bài đã thay đổi ở phiên khác hoặc không còn được sửa. Giữ bản viết hiện tại trước khi tải lại.', 'This attempt changed elsewhere or is no longer editable. Keep your current text before reloading.') : t('Chưa xác nhận thao tác. Thử lại sẽ dùng đúng yêu cầu vừa gửi.', 'The operation is unconfirmed. Retry will send the same request.')}</p><div className="mt-2 flex flex-wrap gap-2">{state.error === 'network' && <Button size="sm" onClick={() => { void (state.pendingSubmit || expired ? session.submit(en ? 'en' : 'vi', expired) : session.save()).catch(() => {}); }}>{t('Thử lại', 'Retry')}</Button>}<Button size="sm" onClick={() => setShowCopy(value => !value)}>{t('Giữ bản viết hiện tại', 'Keep current writing')}</Button><Button size="sm" onClick={() => setReloadConfirm(true)}>{t('Tải lại từ máy chủ', 'Reload from server')}</Button></div></> : expired ? <p className="m-0">{t('Đã hết thời gian. Máy chủ chỉ nhận bản nháp đã lưu trước hạn.', 'Time has ended. Only the draft saved before the deadline is accepted.')}</p> : <p className="m-0">{t('AI chưa được cấu hình. Nộp bài sẽ lưu bài viết để chờ phản hồi sau; hiện chưa có điểm chấm.', 'AI is not configured yet. Submitting saves your response to await feedback; no grade is issued yet.')}</p>}
          </div>
        </>}</div>
      </div>
    </div>
    <Dialog open={confirm} onClose={() => setConfirm(false)} ariaLabelledBy="submit-writing-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-6"><h2 id="submit-writing-title" className="m-0 pr-8 text-section font-bold">{t('Lưu và nộp bài viết?', 'Save and submit your writing?')}</h2><p className="m-0 text-ui text-ink-muted">{t('Sau khi nộp, bài viết được giữ nguyên. Dịch vụ AI hiện chưa được cấu hình nên chưa có điểm hoặc nhận xét.', 'Your submitted response becomes read-only. AI grading is not configured yet, so there is no score or feedback.')}</p><Button variant="primary" onClick={() => { setConfirm(false); void session.submit(en ? 'en' : 'vi', expired).catch(() => {}); }}>{t('Xác nhận nộp bài', 'Confirm submission')}</Button></div></Dialog>
    <Dialog open={showCopy} onClose={() => setShowCopy(false)} ariaLabelledBy="copy-writing-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-6"><h2 id="copy-writing-title" className="m-0 pr-8 text-section font-bold">{t('Giữ bản viết hiện tại', 'Keep current writing')}</h2><label className="grid gap-2 text-caption">{t('Sao chép và lưu riêng bản này trước khi tải lại', 'Copy and keep this text before reloading')}<textarea readOnly value={state.text} onFocus={event => event.target.select()} className="h-64 w-full rounded-control border border-edge bg-surface p-3 text-ui text-ink" /></label></div></Dialog>
    <Dialog open={reloadConfirm} onClose={() => setReloadConfirm(false)} ariaLabelledBy="reload-writing-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-6"><h2 id="reload-writing-title" className="m-0 pr-8 text-section font-bold">{t('Thay bằng bản đã lưu trên máy chủ?', 'Replace with the saved server copy?')}</h2><p className="m-0 text-ui text-ink-muted">{t('Phần chưa lưu ở màn hình này sẽ bị thay thế. Hãy sao chép riêng nếu cần giữ lại.', 'Unsaved text on this screen will be replaced. Copy it first if you need to keep it.')}</p><Button onClick={reload}>{t('Đã giữ bản viết, tải lại', 'I kept my text — reload')}</Button></div></Dialog>
  </section>;
}
function WritingSaved({ attempt, en }: { attempt: WritingAttempt; en: boolean }) {
  return <div className="grid min-h-36 content-start gap-2 rounded-control border border-line bg-accent/25 p-4" role="status"><strong className="text-section">{en ? 'Your writing is saved' : 'Đã lưu bài viết của bạn'}</strong><p className="m-0 text-ui text-ink-muted">{en ? 'AI feedback is awaiting service configuration. Your response is kept in your history; there is no score yet.' : 'Phản hồi AI đang chờ cấu hình dịch vụ. Bài viết được giữ trong lịch sử; hiện chưa có điểm chấm.'}</p><Link href="/luyen-viet/" className="mt-2 text-ui text-link underline underline-offset-4">{en ? 'Back to your writing' : 'Về danh sách bài viết'}</Link></div>;
}
