'use client';

import { FocusRoom, type RoomGroup } from './focus-room';
import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createAnswerSession } from '../lib/answer-session';
import {
  flattenExamAttempt,
  loadExamAttempt,
  saveExamAnswers,
  submitExam,
  type ExamResult,
  type FlatExamAttempt,
} from '../lib/exam-api';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ExamResultSummary } from './exam-result';
import { orderedGroupQuestions, sharedListeningAudio } from '../lib/exam-navigation';
import { useServerDeadline } from './study/use-server-deadline';
import { Button } from './ui/button';
import { ExamRoomSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';

type ExamSession = ReturnType<typeof createAnswerSession<FlatExamAttempt, ExamResult>>;
export function ExamPractice() {
  const params = useSearchParams();
  const id = params.get('attempt');
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const login = useAuthModal();
  return (
    <PageContainer variant="wide" className="grid gap-5 py-4">
      <Link href="/thi-thu/" className="text-ui text-link underline underline-offset-4">
        {en ? 'Back to tests' : 'Về danh sách đề'}
      </Link>
      {!ready ? (
        <ExamRoomSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} />
      ) : !user ? (
        <Card>
          <p>
            {en ? 'Sign in to open your saved attempt.' : 'Đăng nhập để mở lượt làm bài của bạn.'}
          </p>
          <Button onClick={login}>{en ? 'Sign in' : 'Đăng nhập'}</Button>
        </Card>
      ) : !id ? (
        <Card>
          <p>
            {en
              ? 'Choose a test from the catalog to begin.'
              : 'Chọn một đề trong danh sách để bắt đầu.'}
          </p>
        </Card>
      ) : (
        <AttemptLoader key={`${user.id}:${id}`} id={id} en={en} />
      )}
    </PageContainer>
  );
}
function AttemptLoader({ id, en }: { id: string; en: boolean }) {
  const [session, setSession] = useState<ExamSession | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let current: ExamSession | null = null;
    setSession(null);
    setError(false);
    loadExamAttempt(id, controller.signal)
      .then(value => {
        if (controller.signal.aborted) return;
        const initial = flattenExamAttempt(value);
        if (!initial.questions.length) throw new Error('Empty attempt snapshot');
        current = createAnswerSession<FlatExamAttempt, ExamResult>(
          initial,
          {
            save: async (attempt, input, signal) =>
              flattenExamAttempt(await saveExamAnswers(attempt, input, signal)),
            submit: submitExam,
          },
          () => crypto.randomUUID()
        );
        setSession(current);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => {
      controller.abort();
      current?.dispose();
    };
  }, [id, revision]);
  return (
    <StableContent pending={!session && !error}>
      {session ? (
        <ExamRoom
          key={revision}
          session={session}
          en={en}
          reload={() => setRevision(value => value + 1)}
        />
      ) : !error ? (
        <ExamRoomSkeleton label={en ? 'Loading attempt…' : 'Đang tải lượt làm bài…'} />
      ) : (
        <Card className="grid min-h-96 content-center justify-items-center gap-3">
          <p role={error ? 'alert' : 'status'}>
            {error
              ? en
                ? 'This attempt could not load or is not accessible.'
                : 'Chưa tải được lượt làm bài hoặc bạn không có quyền truy cập.'
              : en
                ? 'Loading attempt…'
                : 'Đang tải lượt làm bài…'}
          </p>
          {error && (
            <Button onClick={() => setRevision(value => value + 1)}>
              {en ? 'Retry' : 'Thử lại'}
            </Button>
          )}
        </Card>
      )}
    </StableContent>
  );
}
function ExamRoom({
  session,
  en,
  reload,
}: {
  session: ExamSession;
  en: boolean;
  reload: () => void;
}) {
  const router = useRouter();
  const t = (vi: string, english: string) => (en ? english : vi);
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const { attempt, result } = state;
  const [position, move] = useState<{ index: number; readingNumber?: string }>({ index: 0 });
  const remaining = useServerDeadline(attempt.expiresAt, attempt.serverNow);
  const autoTried = useRef(attempt.status !== 'IN_PROGRESS');
  const expired = remaining === 0 || attempt.status === 'EXPIRED';
  const conflict = state.error === 'conflict';
  const blocked = expired || state.submitting || state.pendingSubmit || conflict;
  useEffect(() => {
    if (expired && !result && !state.submitting && !autoTried.current) {
      autoTried.current = true;
      void session.submit(true).catch(() => {});
    }
  }, [expired, result, state.submitting, session]);
  if (result) return <ExamResultSummary result={result} en={en} />;

  const groups: RoomGroup[] = attempt.groups
    .filter(g => g.questions.length)
    .map(g => ({
      part: g.part,
      instructions: g.instructions,
      clip: g.audioUrl,
      passage: g.passage ?? '',
      images: g.imageUrl ? [g.imageUrl] : [],
      questions: orderedGroupQuestions(g).map(q => ({
        number: String(q.questionNumber),
        text: q.prompt === 'Question ' + q.questionNumber + '.' ? '' : q.prompt,
        choices: q.options.map(option => option.text),
        keys: q.options.map(option => option.key),
      })),
    }))
    .sort((a, b) => Number(a.questions[0].number) - Number(b.questions[0].number));
  const byNumber = new Map(attempt.questions.map(q => [String(q.questionNumber), q.id]));
  const saved = new Map(state.answers.map(answer => [answer.questionId, answer]));
  const answers: Record<string, string> = {};
  const flags: string[] = [];
  for (const [number, id] of byNumber) {
    const answer = saved.get(id);
    if (answer?.selectedKey) answers[number] = answer.selectedKey;
    if (answer?.flagged) flags.push(number);
  }
  function select(number: string, selectedKey: string | null, flagged: boolean, elapsed: number) {
    const questionId = byNumber.get(number);
    if (!questionId || blocked) return;
    const durationMs = Math.min(3600000, (saved.get(questionId)?.durationMs ?? 0) + elapsed);
    session.select({ questionId, selectedKey, flagged, durationMs });
  }
  async function exit() {
    if (state.submitting) return;
    if (state.dirtyCount && !blocked) {
      try {
        await session.save();
      } catch {
        return;
      }
    }
    router.push('/thi-thu/');
  }
  const warning = conflict ? (
    <div role="alert" className="p-2">
      {t(
        'Lượt thi đã thay đổi. Tải lại sẽ bỏ đáp án chưa lưu.',
        'Attempt changed. Reloading discards unsaved edits.'
      )}
      <button onClick={reload}>{t('Tải lại lượt làm bài', 'Reload attempt')}</button>
    </div>
  ) : state.error && !state.submitting ? (
    <div role="alert" className="p-2">
      {expired
        ? t('Hết giờ. Chỉ các đáp án đã lưu được chấm.', 'Time expired. Only saved answers count.')
        : t('Chưa xác nhận được thay đổi.', 'Changes were not confirmed.')}
      {!blocked && (
        <button disabled={state.saving} onClick={() => void session.save().catch(() => {})}>
          {t('Thử lưu lại', 'Retry saving')}
        </button>
      )}
    </div>
  ) : null;
  const retrySubmit = state.pendingSubmit
    ? t('Gửi lại bài nộp', 'Retry submission')
    : expired
      ? t('Chấm bài đã lưu', 'Grade saved answers')
      : undefined;
  const status = state.error
    ? undefined
    : state.submitting
      ? t('Đang nộp…', 'Submitting…')
      : state.saving || state.dirtyCount
        ? t('Đang lưu…', 'Saving…')
        : t('Đã lưu', 'Saved');

  return (
    <FocusRoom
      en={en}
      title={attempt.testTitle}
      groups={groups}
      seconds={remaining}
      audio={sharedListeningAudio(attempt.groups) ?? ''}
      a={{
        ...position,
        answers,
        flags,
        done: false,
        end: Date.parse(attempt.expiresAt),
        parts: [...new Set(groups.map(g => g.part))],
      }}
      navigate={(index, readingNumber) => move({ index, readingNumber })}
      onAnswer={select}
      onSubmit={() => void session.submit(expired).catch(() => {})}
      exit={exit}
      warning={warning}
      status={status}
      blocked={blocked}
      submitting={state.submitting || conflict}
      retrySubmit={retrySubmit}
    />
  );
}
