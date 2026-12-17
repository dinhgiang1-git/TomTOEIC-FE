'use client';

import { AssessmentIcon } from './ui/page-icons';
import { StableContent } from './ui/stable-content';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Clock3, RefreshCw, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  loadCurrentDiagnostic,
  loadDiagnostic,
  loadDiagnosticAvailability,
  saveDiagnosticAnswers,
  startDiagnostic,
  submitDiagnostic,
  type DiagnosticAttempt,
  type DiagnosticAvailability,
  type DiagnosticGoal,
  type DiagnosticResult,
} from '../lib/assessment-api';
import { createDiagnosticSession } from '../lib/diagnostic-session';
import { cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { DiagnosticGoals } from './study/diagnostic-goals';
import { DiagnosticQuestion } from './study/diagnostic-question';
import { useServerDeadline } from './study/use-server-deadline';
import { useAttemptDuration } from './study/use-attempt-duration';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { ButtonLink } from './ui/button-link';
import { ExamRoomSkeleton, PanelSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';
import { usePageTitle } from './ui-text';

export function DiagnosticAssessment() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const signIn = useAuthModal();
  usePageTitle(en ? 'Starting assessment' : 'Kiểm tra đầu vào');
  return (
    <PageContainer className="grid gap-5 py-4">
      <header>
        <h1 className="flex items-center gap-2.5 m-0 text-page font-bold">
          <AssessmentIcon />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {en ? 'Starting assessment' : 'Kiểm tra đầu vào'}
          </span>
        </h1>
        <p className="mb-0 mt-2 text-ui text-ink-muted">
          {en
            ? 'A short assessment to suggest a starting point for your learning.'
            : 'Một lượt kiểm tra ngắn để gợi ý điểm bắt đầu cho bạn.'}
        </p>
      </header>
      {!ready ? (
        <PanelSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} />
      ) : (
        <DiagnosticHome
          key={user?.id ?? 'guest'}
          signedIn={Boolean(user)}
          en={en}
          signIn={signIn}
        />
      )}
    </PageContainer>
  );
}
function DiagnosticHome({
  signedIn,
  en,
  signIn,
}: {
  signedIn: boolean;
  en: boolean;
  signIn: () => void;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('attempt');
  const retake = params.get('retake') === '1' && !id;
  const [revision, setRevision] = useState(0);
  const [availability, setAvailability] = useState<DiagnosticAvailability | null>(null);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [attempt, setAttempt] = useState<DiagnosticAttempt | null>(null);
  const attemptRef = useRef<DiagnosticAttempt | null>(null);
  const [loading, setLoading] = useState(signedIn && !retake);
  const [loadError, setLoadError] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(false);
  const [startJob, setStartJob] = useState<(DiagnosticGoal & { requestId: string }) | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setAvailabilityError(false);
    loadDiagnosticAvailability(controller.signal)
      .then(value => {
        if (!controller.signal.aborted) setAvailability(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailabilityError(true);
      });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => {
    if (!signedIn) return;
    if (retake) {
      attemptRef.current = null;
      setAttempt(null);
      setLoadError(false);
      setLoading(false);
      return;
    }
    if (id && attemptRef.current?.id === id && revision === 0) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    setAttempt(null);
    const load = id
      ? loadDiagnostic(id, controller.signal)
      : loadCurrentDiagnostic(controller.signal).then(value => value.attempt);
    load
      .then(value => {
        if (!controller.signal.aborted) {
          attemptRef.current = value;
          setAttempt(value);
          if (value && !id)
            router.replace('/kiem-tra-dau-vao/?attempt=' + encodeURIComponent(value.id), {
              scroll: false,
            });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [signedIn, id, retake, revision]);
  useEffect(() => () => request.current?.abort(), []);
  async function start(goal: DiagnosticGoal & { requestId?: string }) {
    if (!availability?.ready || starting) return;
    const value = { ...goal, requestId: goal.requestId ?? crypto.randomUUID() };
    setStartJob(value);
    setStarting(true);
    setStartError(false);
    const controller = new AbortController();
    request.current = controller;
    try {
      const next = await startDiagnostic(value, controller.signal);
      if (!controller.signal.aborted) {
        attemptRef.current = next;
        setAttempt(next);
        setStartJob(null);
        router.replace('/kiem-tra-dau-vao/?attempt=' + encodeURIComponent(next.id), {
          scroll: false,
        });
      }
    } catch {
      if (!controller.signal.aborted) setStartError(true);
    } finally {
      if (!controller.signal.aborted) setStarting(false);
    }
  }
  const reload = () => setRevision(value => value + 1);
  if (loading && !loadError)
    return <ExamRoomSkeleton label={t('Đang tải lượt kiểm tra…', 'Loading assessment…')} />;
  if (loadError)
    return (
      <Card className="grid min-h-80 content-center justify-items-center gap-4">
        <p className="m-0 text-ui" role={loadError ? 'alert' : 'status'}>
          {loadError
            ? t(
                'Chưa tải được lượt kiểm tra. Các đáp án đã lưu vẫn ở tài khoản.',
                'Your assessment could not load. Saved answers remain on your account.'
              )
            : t('Đang tải lượt kiểm tra…', 'Loading assessment…')}
        </p>
        {loadError && <Button onClick={reload}>{t('Thử lại', 'Try again')}</Button>}
      </Card>
    );
  if (attempt)
    return (
      <DiagnosticSession
        key={`${attempt.id}:${revision}`}
        initial={attempt}
        en={en}
        reload={reload}
      />
    );
  return (
    <div className="grid gap-4">
      {availabilityError ? (
        <Card>
          <p className="mt-0" role="alert">
            {t(
              'Chưa kiểm tra được tình trạng ngân hàng câu hỏi.',
              'Question bank availability could not load.'
            )}
          </p>
          <Button size="sm" onClick={reload}>
            {t('Thử lại', 'Try again')}
          </Button>
        </Card>
      ) : !availability ? (
        <p role="status">{t('Đang kiểm tra ngân hàng câu hỏi…', 'Checking question bank…')}</p>
      ) : !availability.ready ? (
        <DiagnosticUnavailable availability={availability} en={en} />
      ) : !signedIn ? (
        <Card>
          <h2 className="m-0 text-section font-bold">
            {t(
              'Lưu kết quả và tạo lộ trình riêng',
              'Save your result and build your learning plan'
            )}
          </h2>
          <p className="text-ui text-ink-muted">
            {t('Đăng nhập để bắt đầu bài kiểm tra.', 'Sign in to start the assessment.')}
          </p>
          <Button variant="primary" onClick={signIn}>
            {t('Đăng nhập', 'Sign in')}
          </Button>
        </Card>
      ) : (
        <>
          <p className="m-0 text-ui text-ink-muted">
            {t(
              `Khoảng ${availability.estimatedMinutes} phút. Bài sẽ tự nộp khi hết giờ; bạn có thể quay lại bằng cùng tài khoản.`,
              `About ${availability.estimatedMinutes} minutes. The assessment submits when time ends; return using the same account.`
            )}
          </p>
          <DiagnosticGoals
            en={en}
            busy={starting || Boolean(startJob)}
            onStart={goal => void start(goal)}
          />
          {startError && startJob && (
            <Card role="alert">
              <p className="mt-0">
                {t(
                  'Chưa xác nhận đã bắt đầu bài. Gửi lại hoặc tải lượt đang làm để kiểm tra.',
                  'Assessment start was not confirmed. Retry or reload your current assessment.'
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button disabled={starting} onClick={() => void start(startJob)}>
                  {t('Gửi lại', 'Retry')}
                </Button>
                <Button
                  disabled={starting}
                  onClick={() => {
                    setStartJob(null);
                    setStartError(false);
                    reload();
                  }}
                >
                  {t('Tải lượt đang làm', 'Reload current assessment')}
                </Button>
              </div>
            </Card>
          )}
        </>
      )}
      <Link href="/lo-trinh/" className="text-ui text-link underline underline-offset-4">
        {t('Về lộ trình học', 'Back to learning path')}
      </Link>
    </div>
  );
}
export function DiagnosticUnavailable({
  availability,
  en,
}: {
  availability: DiagnosticAvailability;
  en: boolean;
}) {
  return (
    <Card className="grid gap-3 border-l-warning">
      <h2 className="m-0 text-section font-bold">
        {en ? 'Assessment content is being prepared' : 'Bài kiểm tra đang được chuẩn bị'}
      </h2>
      <p className="m-0 text-ui text-ink-muted">
        {en
          ? 'The assessment will open once the question bank and listening materials have been reviewed.'
          : 'Bài kiểm tra sẽ mở khi ngân hàng câu hỏi và tư liệu nghe đã được kiểm tra đầy đủ.'}
      </p>
      <p className="m-0 text-caption text-ink-muted">
        {en
          ? `${availability.activeQuestions} active questions · at least ${availability.requiredQuestions} required across Parts 1–7.`
          : `${availability.activeQuestions} câu đang mở · cần ít nhất ${availability.requiredQuestions} câu đủ điều kiện, phủ Part 1–7.`}
      </p>
      {availability.reasons.length > 0 && (
        <details className="text-caption text-ink-muted">
          <summary className="cursor-pointer">
            {en ? 'Preparation status' : 'Tình trạng chuẩn bị'}
          </summary>
          <ul className="mb-0 mt-2 grid gap-1 pl-5">
            {availability.reasons.map((reason, index) => (
              <li key={index}>{reason}</li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
function DiagnosticSession({
  initial,
  en,
  reload,
}: {
  initial: DiagnosticAttempt;
  en: boolean;
  reload: () => void;
}) {
  const [session, setSession] = useState<ReturnType<typeof createDiagnosticSession> | null>(null);
  useEffect(() => {
    const value = createDiagnosticSession(
      initial,
      { save: saveDiagnosticAnswers, submit: submitDiagnostic },
      () => crypto.randomUUID()
    );
    setSession(value);
    return () => value.dispose();
  }, [initial]);
  return session ? (
    <DiagnosticRoom session={session} en={en} reload={reload} />
  ) : (
    <p role="status">{en ? 'Preparing assessment…' : 'Đang chuẩn bị bài…'}</p>
  );
}
function DiagnosticRoom({
  session,
  en,
  reload,
}: {
  session: ReturnType<typeof createDiagnosticSession>;
  en: boolean;
  reload: () => void;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const { attempt, result } = state;
  const [index, setIndex] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const remaining = useServerDeadline(attempt.expiresAt, attempt.serverNow);
  const autoTried = useRef(attempt.status !== 'IN_PROGRESS');
  const question = attempt.questions[index];
  const selected = state.answers.find(answer => answer.questionId === question?.id);
  const takeDuration = useAttemptDuration(
    `${attempt.id}:${question?.id}:${selected?.selectedKey ?? ''}`,
    !state.submitting && !result && remaining > 0
  );
  useEffect(() => {
    if (remaining === 0 && !result && !state.submitting && !autoTried.current) {
      autoTried.current = true;
      setConfirm(false);
      void session.submit(true).catch(() => {});
    }
  }, [remaining, result, state.submitting, session]);
  if (result) return <DiagnosticResultView result={result} en={en} />;
  const expired = remaining === 0 || attempt.status === 'EXPIRED';
  const blocked = state.submitting || state.pendingSubmit || state.error === 'conflict' || expired;
  const answered = state.answers.filter(answer => answer.selectedKey !== null).length;
  function choose(key: string | null) {
    if (!question || blocked) return;
    session.select({
      questionId: question.id,
      selectedKey: key,
      durationMs: Math.min(3600000, (selected?.durationMs ?? 0) + (takeDuration() ?? 0)),
    });
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface px-4 py-3">
        <span className="text-ui">
          {t('Đã chọn', 'Answered')} {answered}/{attempt.questions.length}
        </span>
        <span
          className="inline-flex items-center gap-2 text-learning font-semibold tabular-nums"
          role="timer"
          aria-label={t('Thời gian còn lại', 'Time remaining')}
        >
          <Clock3 size={18} aria-hidden="true" />
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
        </span>
      </div>
      <ProgressBar
        value={answered}
        max={attempt.questions.length}
        aria-label={t('Số câu đã chọn đáp án', 'Questions answered')}
      />
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={t('Chọn câu hỏi', 'Choose question')}
      >
        {attempt.questions.map((item, position) => (
          <Button
            key={item.id}
            size="xs"
            pressed={position === index}
            onClick={() => setIndex(position)}
            aria-label={t(`Câu ${position + 1}`, `Question ${position + 1}`)}
            className={
              state.answers.some(answer => answer.questionId === item.id && answer.selectedKey)
                ? 'border-link'
                : undefined
            }
          >
            {position + 1}
          </Button>
        ))}
      </div>
      <Card padding="lg" className="grid min-h-[30rem] content-start gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-learning font-semibold">
            Part {question?.part} · {t('Câu', 'Question')} {index + 1}/{attempt.questions.length}
          </h2>
          <Button
            size="sm"
            variant="ghost"
            disabled={blocked || !selected?.selectedKey}
            onClick={() => choose(null)}
          >
            {t('Bỏ lựa chọn', 'Clear choice')}
          </Button>
        </div>
        <StableContent>
          {question && (
            <DiagnosticQuestion
              key={question.id}
              question={question}
              position={index + 1}
              selected={selected?.selectedKey ?? null}
              disabled={blocked}
              en={en}
              onSelect={choose}
            />
          )}
        </StableContent>
      </Card>
      <div className="flex items-center justify-between gap-3">
        <Button size="sm" disabled={index === 0} onClick={() => setIndex(value => value - 1)}>
          <ChevronLeft size={16} aria-hidden="true" />
          {t('Câu trước', 'Previous')}
        </Button>
        <Button
          size="sm"
          disabled={index >= attempt.questions.length - 1}
          onClick={() => setIndex(value => value + 1)}
        >
          {t('Câu tiếp', 'Next')}
          <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </div>
      <div
        className="grid h-44 content-start gap-3 overflow-y-auto rounded-control border border-line bg-surface p-4 text-ui"
        role="status"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-ink-muted">
            {state.submitting
              ? t('Đang nộp bài…', 'Submitting…')
              : expired
                ? t(
                    'Đã hết giờ. Bài nộp chỉ gồm đáp án đã được lưu trước hạn.',
                    'Time is up. Only answers saved before the deadline will be graded.'
                  )
                : state.error
                  ? t('Chưa xác nhận lưu được thay đổi.', 'Changes were not confirmed saved.')
                  : state.saving || state.dirtyCount
                    ? t('Đang lưu đáp án…', 'Saving answers…')
                    : t('Đã lưu các lựa chọn.', 'Choices saved.')}
          </span>
          <Button
            variant="primary"
            disabled={state.submitting || state.error === 'conflict'}
            onClick={() =>
              state.pendingSubmit || expired
                ? void session.submit(expired).catch(() => {})
                : setConfirm(true)
            }
          >
            {state.pendingSubmit
              ? t('Gửi lại bài nộp', 'Retry submission')
              : expired
                ? t('Chấm bài đã lưu', 'Grade saved answers')
                : t('Nộp bài', 'Submit')}
          </Button>
        </div>
        {state.error === 'conflict' ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {t(
                'Bài đã thay đổi hoặc lịch lưu đã hết hạn. Tải lại trước khi tiếp tục; thay đổi chưa lưu sẽ được bỏ.',
                'The assessment changed or its saving window ended. Reload before continuing; unsaved edits will be discarded.'
              )}
            </span>
            <Button size="sm" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              {t('Tải lại bài', 'Reload assessment')}
            </Button>
          </div>
        ) : (
          state.error === 'network' &&
          !state.pendingSubmit && (
            <Button
              size="sm"
              className="justify-self-start"
              disabled={state.saving || state.submitting}
              onClick={() => void session.save().catch(() => {})}
            >
              {t('Thử lưu lại', 'Retry saving')}
            </Button>
          )
        )}
      </div>
      <p className="m-0 text-caption text-ink-muted">
        {t(
          'Đáp án được lưu trên tài khoản. Hết giờ do máy chủ quyết định; đây là bài đánh giá nội bộ, không phải điểm TOEIC chính thức.',
          'Answers are saved on your account. The server enforces the deadline. This internal assessment is not an official TOEIC score.'
        )}
      </p>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        closeLabel={t('Đóng', 'Close')}
        ariaLabelledBy="diagnostic-submit-title"
      >
        <div className="grid gap-4 p-6">
          <h2 id="diagnostic-submit-title" className="m-0 pr-8 text-section font-bold">
            {t('Nộp bài kiểm tra?', 'Submit assessment?')}
          </h2>
          <p className="m-0 text-ui">
            {t(
              `Bạn đã chọn ${answered}/${attempt.questions.length} câu. Câu bỏ trống sẽ được tính sai.`,
              `You have answered ${answered}/${attempt.questions.length} questions. Unanswered questions count as incorrect.`
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setConfirm(false);
                void session.submit(expired).catch(() => {});
              }}
            >
              {t('Nộp và xem kết quả', 'Submit and view result')}
            </Button>
            <Button onClick={() => setConfirm(false)}>{t('Làm tiếp', 'Keep working')}</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
export function DiagnosticResultView({ result, en }: { result: DiagnosticResult; en: boolean }) {
  const t = (vi: string, english: string) => (en ? english : vi);
  return (
    <div className="grid gap-5">
      <Card padding="lg" className="grid gap-4">
        <p className="m-0 text-ui text-link">{t('Ước lượng tham khảo', 'Reference estimate')}</p>
        <h2 className="m-0 text-section font-bold">
          {t('Điểm bắt đầu của bạn', 'Your starting point')}
        </h2>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="m-0 text-caption text-ink-muted">Listening</p>
            <strong className="text-page tabular-nums">{result.estimatedListening}</strong>
          </div>
          <div>
            <p className="m-0 text-caption text-ink-muted">Reading</p>
            <strong className="text-page tabular-nums">{result.estimatedReading}</strong>
          </div>
          <div>
            <p className="m-0 text-caption text-ink-muted">{t('Tổng', 'Total')}</p>
            <strong className="text-page tabular-nums">{result.estimatedTotal}</strong>
          </div>
        </div>
        <p className="m-0 text-ui text-ink-muted">
          {t(
            'Đây là ước lượng nội bộ từ bài ngắn, chưa được hiệu chỉnh theo đề ETS và không cam kết điểm thi thực tế.',
            'This short internal estimate is not calibrated against ETS test forms and does not guarantee an exam score.'
          )}
        </p>
        <p className="m-0 text-ui">
          {result.correctCount}/{result.questionCount} {t('câu đúng', 'correct')}
          {result.timedOut &&
            t(
              ' · Nộp sau khi hết giờ, chỉ chấm đáp án lưu trước hạn.',
              ' · Submitted after time ended; only previously saved answers were graded.'
            )}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href="/lo-trinh/" variant="primary">
            {result.planActivated
              ? t('Mở lộ trình của tôi', 'Open my learning plan')
              : t('Mở lộ trình đang dùng', 'Open current learning plan')}
          </ButtonLink>
          <ButtonLink href="/kiem-tra-dau-vao/?retake=1" variant="secondary">
            <RotateCcw size={16} aria-hidden="true" />
            {t('Làm lại kiểm tra đầu vào', 'Retake diagnostic')}
          </ButtonLink>
        </div>
        {!result.planActivated && (
          <p className="m-0 text-caption text-ink-muted">
            {t(
              'Kết quả này không thay thế lộ trình được tạo từ lượt mới hơn.',
              'This result does not replace the plan from a newer assessment.'
            )}
          </p>
        )}
      </Card>
      <Card>
        <h3 className="mb-4 mt-0 text-learning font-semibold">{t('Theo từng Part', 'By Part')}</h3>
        <div className="grid gap-3">
          {result.parts.map(part => (
            <div
              key={part.part}
              className="grid grid-cols-[auto_1fr_auto] items-center gap-4 border-t border-line pt-3 text-ui"
            >
              <strong>Part {part.part}</strong>
              <span className="text-ink-muted">
                {part.correctCount}/{part.questionCount} {t('đúng', 'correct')}
              </span>
              <span className="tabular-nums">{part.accuracyPercent}%</span>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <h3 className="mb-3 mt-0 text-learning font-semibold">
          {t('Nên luyện thêm', 'Suggested practice')}
        </h3>
        {result.weakSkills.length ? (
          <ul className="m-0 grid gap-3 pl-5 text-ui">
            {result.weakSkills.map(item => (
              <li key={`${item.part}:${item.skillTag}`}>
                Part {item.part} ·{' '}
                <span className="[overflow-wrap:anywhere]">
                  {item.skillTag.replaceAll('_', ' ')}
                </span>
                <span className="text-ink-muted">
                  {' '}
                  · {item.correctCount}/{item.questionCount} {t('đúng', 'correct')}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-ui text-ink-muted">
            {t('Chưa có nhóm kỹ năng được gợi ý.', 'No skill suggestions are available.')}
          </p>
        )}
      </Card>
      <details className="rounded-control border border-line bg-surface p-4">
        <summary className="cursor-pointer text-learning font-semibold">
          {t('Xem lời giải chi tiết', 'Review explanations')}
        </summary>
        <ol className="mb-0 mt-4 grid list-none gap-5 p-0">
          {result.review.map((item, index) => (
            <li key={item.questionId} className="grid gap-3 border-t border-line pt-4 text-ui">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="m-0 font-semibold">
                  {t('Câu', 'Question')} {index + 1} · Part {item.part}
                </p>
                <Badge tone={item.isCorrect ? 'success' : 'danger'} size="sm">
                  {item.isCorrect ? t('Đúng', 'Correct') : t('Chưa đúng', 'Incorrect')}
                </Badge>
              </div>
              {item.passage && (
                <div
                  lang="en"
                  className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-control border border-line bg-surface-muted/60 p-3 text-ui leading-relaxed [overflow-wrap:anywhere]"
                >
                  {item.passage}
                </div>
              )}
              {item.prompt && (
                <p
                  lang="en"
                  className="m-0 whitespace-pre-wrap text-learning font-semibold [overflow-wrap:anywhere]"
                >
                  {item.prompt}
                </p>
              )}
              {item.options && item.options.length > 0 ? (
                <ul className="m-0 grid list-none gap-2 p-0">
                  {item.options.map(option => {
                    const isCorrectOption = option.key === item.correctKey;
                    const isSelectedOption = option.key === item.selectedKey;
                    const isWrongSelected = isSelectedOption && !isCorrectOption;
                    return (
                      <li
                        key={option.key}
                        className={cx(
                          'flex flex-wrap items-baseline justify-between gap-2 rounded-control border px-3 py-2 text-ui [overflow-wrap:anywhere]',
                          isCorrectOption
                            ? 'border-[var(--app-answer-correct-edge)] bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)] font-semibold'
                            : isWrongSelected
                              ? 'border-[var(--app-answer-incorrect-edge)] bg-[var(--app-answer-incorrect-bg)] text-[var(--app-answer-incorrect-ink)]'
                              : 'border-line bg-surface text-ink'
                        )}
                      >
                        <span>
                          <strong>{option.key}.</strong> <span lang="en">{option.text}</span>
                        </span>
                        {(isCorrectOption || isSelectedOption) && (
                          <span className="shrink-0 text-caption font-semibold">
                            {isCorrectOption && isSelectedOption
                              ? t('Đáp án đúng · Bạn chọn', 'Correct · Your choice')
                              : isCorrectOption
                                ? t('Đáp án đúng', 'Correct answer')
                                : t('Bạn chọn', 'Your choice')}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="m-0 text-ui text-ink-muted">
                  {t('Bạn chọn', 'Your choice')}: {item.selectedKey ?? '—'} ·{' '}
                  {t('Đáp án', 'Answer')}: {item.correctKey}
                </p>
              )}
              {item.options && item.options.length > 0 && !item.selectedKey && (
                <p className="m-0 text-caption text-ink-muted">
                  {t(
                    'Bạn chưa chọn đáp án cho câu này.',
                    'You did not select an answer for this question.'
                  )}
                </p>
              )}
              <p
                lang="vi"
                className="m-0 whitespace-pre-wrap border-l-2 border-warning pl-3 text-learning"
              >
                {item.explanationVi}
              </p>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
