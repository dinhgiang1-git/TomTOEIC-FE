'use client';

import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Clock3, Flag, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createAnswerSession } from '../lib/answer-session';
import { flattenExamAttempt, loadExamAttempt, saveExamAnswers, submitExam, type ExamResult, type FlatExamAttempt } from '../lib/exam-api';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ExamResultSummary } from './exam-result';
import { DiagnosticQuestion } from './study/diagnostic-question';
import { ExamMaterial } from './study/exam-material';
import { useAttemptDuration } from './study/use-attempt-duration';
import { useServerDeadline } from './study/use-server-deadline';
import { Button } from './ui/button';
import { ExamRoomSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';

type ExamSession = ReturnType<typeof createAnswerSession<FlatExamAttempt, ExamResult>>;
export function ExamPractice() {
  const params = useSearchParams(); const id = params.get('attempt'); const { user, ready } = useProgress(); const { preferences } = usePreferences(); const en = preferences.language === 'en'; const login = useAuthModal();
  return <PageContainer variant="wide" className="grid gap-5 py-4"><Link href="/thi-thu/" className="text-ui text-link underline underline-offset-4">{en ? 'Back to tests' : 'Về danh sách đề'}</Link>{!ready ? <ExamRoomSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} /> : !user ? <Card><p>{en ? 'Sign in to open your saved attempt.' : 'Đăng nhập để mở lượt làm bài của bạn.'}</p><Button onClick={login}>{en ? 'Sign in' : 'Đăng nhập'}</Button></Card> : !id ? <Card><p>{en ? 'Choose a test from the catalog to begin.' : 'Chọn một đề trong danh sách để bắt đầu.'}</p></Card> : <AttemptLoader key={`${user.id}:${id}`} id={id} en={en} />}</PageContainer>;
}
function AttemptLoader({ id, en }: { id: string; en: boolean }) {
  const [session, setSession] = useState<ExamSession | null>(null); const [error, setError] = useState(false); const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); let current: ExamSession | null = null; setSession(null); setError(false);
    loadExamAttempt(id, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      const initial = flattenExamAttempt(value);
      if (!initial.questions.length) throw new Error('Empty attempt snapshot');
      current = createAnswerSession<FlatExamAttempt, ExamResult>(initial, { save: async (attempt, input, signal) => flattenExamAttempt(await saveExamAnswers(attempt, input, signal)), submit: submitExam }, () => crypto.randomUUID());
      setSession(current);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => { controller.abort(); current?.dispose(); };
  }, [id, revision]);
  return <StableContent pending={!session && !error}>{session ? <ExamRoom key={revision} session={session} en={en} reload={() => setRevision(value => value + 1)} /> : !error ? <ExamRoomSkeleton label={en ? 'Loading attempt…' : 'Đang tải lượt làm bài…'} /> : <Card className="grid min-h-96 content-center justify-items-center gap-3"><p role={error ? 'alert' : 'status'}>{error ? en ? 'This attempt could not load or is not accessible.' : 'Chưa tải được lượt làm bài hoặc bạn không có quyền truy cập.' : en ? 'Loading attempt…' : 'Đang tải lượt làm bài…'}</p>{error && <Button onClick={() => setRevision(value => value + 1)}>{en ? 'Retry' : 'Thử lại'}</Button>}</Card>}</StableContent>;
}
function ExamRoom({ session, en, reload }: { session: ExamSession; en: boolean; reload: () => void }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState); const { attempt, result } = state;
  const [index, setIndex] = useState(0); const [confirm, setConfirm] = useState(false);
  const remaining = useServerDeadline(attempt.expiresAt, attempt.serverNow); const autoTried = useRef(attempt.status !== 'IN_PROGRESS');
  const question = attempt.questions[index]; const group = attempt.groups.find(item => item.id === question.groupId)!;
  const answer = state.answers.find(item => item.questionId === question.id); const answered = state.answers.filter(item => item.selectedKey !== null).length;
  const takeDuration = useAttemptDuration(`${attempt.id}:${question.id}:${answer?.selectedKey ?? ''}:${answer?.flagged ?? false}`, !state.submitting && !result && remaining > 0);
  useEffect(() => { if (remaining === 0 && !result && !state.submitting && !autoTried.current) { autoTried.current = true; setConfirm(false); void session.submit(true).catch(() => {}); } }, [remaining, result, state.submitting, session]);
  if (result) return <ExamResultSummary result={result} en={en} />;
  const expired = remaining === 0 || attempt.status === 'EXPIRED'; const blocked = expired || state.submitting || state.pendingSubmit || state.error === 'conflict';
  function select(key: string | null, flagged = answer?.flagged ?? false) {
    if (!blocked) session.select({ questionId: question.id, selectedKey: key, flagged, durationMs: Math.min(3600000, (answer?.durationMs ?? 0) + (takeDuration() ?? 0)) });
  }
  const material = group.passage || group.audioUrl || group.imageUrl || group.instructions;
  return <div className="grid gap-4">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="m-0 text-page font-bold">{attempt.testTitle}</h1><p className="mb-0 mt-2 text-ui text-ink-muted">{t('Đã chọn', 'Answered')} {answered}/{attempt.questions.length} · {t('Đánh dấu', 'Flagged')} {state.answers.filter(item => item.flagged).length}</p></div><div className="inline-flex items-center gap-2 rounded-control border border-line bg-surface px-4 py-3 text-learning font-semibold tabular-nums" role="timer" aria-label={t('Thời gian còn lại', 'Time remaining')}><Clock3 size={18} aria-hidden="true" />{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</div></header>
    <ProgressBar value={answered} max={attempt.questions.length} aria-label={t('Câu đã chọn đáp án', 'Questions answered')} />
    <details className="rounded-control border border-line bg-surface p-4"><summary className="cursor-pointer text-ui font-semibold">{t('Điều hướng câu hỏi', 'Question navigator')} · {question.questionNumber}/{attempt.questions.length}</summary><div className="mt-3 grid max-h-52 grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2 overflow-y-auto" role="group" aria-label={t('Danh sách câu', 'Question list')}>{attempt.questions.map((item, position) => { const saved = state.answers.find(value => value.questionId === item.id); return <Button key={item.id} size="xs" pressed={position === index} onClick={() => setIndex(position)} className={saved?.selectedKey ? 'border-link' : undefined} aria-label={t(`Câu ${item.questionNumber}${saved?.flagged ? ', đã đánh dấu' : ''}`, `Question ${item.questionNumber}${saved?.flagged ? ', flagged' : ''}`)}>{item.questionNumber}{saved?.flagged && <Flag size={11} aria-hidden="true" className="text-warning" />}</Button>; })}</div></details>
    <StableContent>
    <Card padding="lg" className="grid min-h-[32rem] content-start gap-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-learning font-semibold">Part {group.part} · {t('Câu', 'Question')} {question.questionNumber}</h2><div className="flex flex-wrap gap-2"><Button size="sm" pressed={answer?.flagged ?? false} disabled={blocked} onClick={() => select(answer?.selectedKey ?? null, !answer?.flagged)}><Flag size={16} aria-hidden="true" />{answer?.flagged ? t('Đã đánh dấu', 'Flagged') : t('Đánh dấu xem lại', 'Flag for review')}</Button><Button size="sm" variant="ghost" disabled={blocked || !answer?.selectedKey} onClick={() => select(null)}>{t('Bỏ lựa chọn', 'Clear choice')}</Button></div></div><div className={material ? 'grid min-w-0 items-start gap-5 lg:grid-cols-2' : 'min-w-0'}>{material && <ExamMaterial key={group.id} group={group} en={en} />}<DiagnosticQuestion key={question.id} question={{ ...question, part: group.part }} position={question.questionNumber} selected={answer?.selectedKey ?? null} disabled={blocked} en={en} onSelect={key => select(key)} /></div></Card>
</StableContent>
    <div className="flex items-center justify-between gap-3"><Button size="sm" disabled={index === 0} onClick={() => setIndex(value => value - 1)}><ChevronLeft size={16} aria-hidden="true" />{t('Câu trước', 'Previous')}</Button><Button size="sm" disabled={index === attempt.questions.length - 1} onClick={() => setIndex(value => value + 1)}>{t('Câu tiếp', 'Next')}<ChevronRight size={16} aria-hidden="true" /></Button></div>
    <div className="grid h-44 content-start gap-3 overflow-y-auto rounded-control border border-line bg-surface p-4 text-ui" role="status" aria-live="polite"><div className="flex flex-wrap items-center justify-between gap-3"><span className="text-ink-muted">{state.submitting ? t('Đang nộp bài…', 'Submitting…') : expired ? t('Đã hết giờ; chỉ đáp án đã lưu trước hạn được chấm.', 'Time expired; only previously saved answers will be graded.') : state.error ? t('Chưa xác nhận được thay đổi.', 'Changes were not confirmed.') : state.saving || state.dirtyCount ? t('Đang lưu đáp án…', 'Saving answers…') : t('Các lựa chọn đã được lưu.', 'Choices saved.')}</span><Button variant="primary" disabled={state.submitting || state.error === 'conflict'} onClick={() => state.pendingSubmit || expired ? void session.submit(expired).catch(() => {}) : setConfirm(true)}>{state.pendingSubmit ? t('Gửi lại bài nộp', 'Retry submission') : expired ? t('Chấm bài đã lưu', 'Grade saved answers') : t('Nộp bài', 'Submit')}</Button></div>{state.error === 'conflict' ? <div className="flex flex-wrap gap-3"><span>{t('Lượt làm bài đã đổi hoặc thời hạn lưu đã kết thúc. Tải lại sẽ bỏ các thay đổi chưa được lưu.', 'This attempt changed or its save window ended. Reloading discards unsaved edits.')}</span><Button size="sm" onClick={reload}><RefreshCw size={16} aria-hidden="true" />{t('Tải lại lượt làm bài', 'Reload attempt')}</Button></div> : state.error === 'network' && !state.pendingSubmit && <Button size="sm" className="justify-self-start" disabled={state.saving || state.submitting} onClick={() => void session.save().catch(() => {})}>{t('Thử lưu lại', 'Retry saving')}</Button>}</div>
    <p className="m-0 text-caption text-ink-muted">{t('Đây là phòng luyện thi với đồng hồ chung, không có giám sát hoặc khóa riêng từng kỹ năng như kỳ thi chính thức.', 'This practice room uses an overall clock, without official proctoring or separate section locks.')}</p>
    <Dialog open={confirm} onClose={() => setConfirm(false)} closeLabel={t('Đóng', 'Close')} ariaLabelledBy="exam-submit-title"><div className="grid gap-4 p-6"><h2 id="exam-submit-title" className="m-0 pr-8 text-section font-bold">{t('Nộp bài luyện?', 'Submit practice test?')}</h2><p className="m-0 text-ui">{t(`Đã chọn ${answered}/${attempt.questions.length} câu; câu bỏ trống tính sai.`, `${answered}/${attempt.questions.length} questions answered; unanswered items count as incorrect.`)}</p><div className="flex flex-wrap gap-2"><Button variant="primary" onClick={() => { setConfirm(false); void session.submit(expired).catch(() => {}); }}>{t('Nộp và xem kết quả', 'Submit and view result')}</Button><Button onClick={() => setConfirm(false)}>{t('Làm tiếp', 'Keep working')}</Button></div></div></Dialog>
  </div>;
}
