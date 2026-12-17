'use client';

import { TurnHint } from './turn-hint';
import { WritingIcon } from './ui/page-icons';
import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  FileText,
  Lightbulb,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  loadWritingAttempt,
  saveWriting,
  startWriting,
  submitWriting,
  writingTypeLabel,
  type WritingAttempt,
  type WritingGradingResult,
  type WritingTaskType,
} from '../lib/writing-api';
import { createWritingSession } from '../lib/writing-session';
import { cx } from '../lib/ui-variants';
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

const PART_CODE: Record<WritingTaskType, string> = {
  OPINION: 'TOEIC Q8',
  EMAIL_REPLY: 'TOEIC Q6–7',
  PHOTO_SENTENCE: 'TOEIC Q1–5',
};

const PHRASE_GROUPS: Record<
  WritingTaskType,
  Array<{ labelVi: string; labelEn: string; phrases: string[] }>
> = {
  OPINION: [
    {
      labelVi: 'Mở bài & Nêu quan điểm',
      labelEn: 'Opening & Stance',
      phrases: ['In my view,', 'I firmly believe that', 'From a long-term perspective,'],
    },
    {
      labelVi: 'Phát triển luận điểm & Ví dụ',
      labelEn: 'Developing Ideas',
      phrases: ['First and foremost,', 'Furthermore,', 'For instance,', 'As a result,'],
    },
    {
      labelVi: 'Phản biện & So sánh',
      labelEn: 'Counterpoint',
      phrases: ['Admittedly,', 'On the other hand,', 'Nevertheless,', 'Despite this concern,'],
    },
    {
      labelVi: 'Kết luận',
      labelEn: 'Conclusion',
      phrases: ['In conclusion,', 'All things considered,', 'Therefore,'],
    },
  ],
  EMAIL_REPLY: [
    {
      labelVi: 'Mở đầu chuyên nghiệp',
      labelEn: 'Opening',
      phrases: [
        'Thank you for reaching out regarding',
        'I am writing in response to',
        'I appreciate your prompt update.',
      ],
    },
    {
      labelVi: 'Trình bày & Đề xuất',
      labelEn: 'Proposals & Details',
      phrases: [
        'I would like to propose',
        'Please find attached',
        'Could you please confirm whether',
      ],
    },
    {
      labelVi: 'Kết thúc email',
      labelEn: 'Closing',
      phrases: [
        'Please let me know if you need any further details.',
        'I look forward to hearing from you.',
        'Best regards,',
      ],
    },
  ],
  PHOTO_SENTENCE: [
    {
      labelVi: 'Mô tả vị trí & Hành động',
      labelEn: 'Location & Action',
      phrases: ['in front of', 'next to', 'at the counter', 'is discussing', 'are reviewing'],
    },
  ],
};

export function WritingPractice() {
  const id = useSearchParams().get('attempt');
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const login = useAuthModal();
  usePageTitle(en ? 'Writing practice' : 'Luyện viết');
  return (
    <PageContainer variant="wide" className="grid gap-4 py-2 sm:py-3">
      {!ready ? (
        <WritingRoomSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} />
      ) : !user ? (
        <Card className="mx-auto grid max-w-lg gap-3">
          <p className="m-0">
            {en ? 'Sign in to open your writing.' : 'Đăng nhập để mở bài viết của bạn.'}
          </p>
          <Button variant="primary" className="justify-self-start" onClick={login}>
            {en ? 'Sign in' : 'Đăng nhập'}
          </Button>
        </Card>
      ) : !id ? (
        <Card className="mx-auto grid max-w-lg gap-3">
          <p className="m-0">
            {en ? 'Choose a writing task to begin.' : 'Chọn một bài viết để bắt đầu.'}
          </p>
          <Link
            href="/luyen-viet/"
            className="text-ui font-semibold text-link underline underline-offset-4"
          >
            {en ? 'Go to writing catalog' : 'Mở danh sách bài viết'}
          </Link>
        </Card>
      ) : (
        <WritingLoader key={user.id + ':' + id} id={id} en={en} />
      )}
    </PageContainer>
  );
}

function WritingLoader({ id, en }: { id: string; en: boolean }) {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let current: Session | null = null;
    setSession(null);
    setError(false);
    loadWritingAttempt(id, controller.signal)
      .then(value => {
        if (controller.signal.aborted) return;
        current = createWritingSession(value, { save: saveWriting, submit: submitWriting }, () =>
          crypto.randomUUID()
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
        <WritingRoom
          key={revision}
          session={session}
          en={en}
          reload={() => setRevision(value => value + 1)}
        />
      ) : !error ? (
        <WritingRoomSkeleton label={en ? 'Loading your writing…' : 'Đang tải bài viết…'} />
      ) : (
        <Card className="grid min-h-[36rem] content-center justify-items-center gap-4">
          <p role="alert">
            {en
              ? 'This attempt could not load. Check your account or try again.'
              : 'Chưa tải được bài viết. Hãy kiểm tra tài khoản hoặc thử lại.'}
          </p>
          <Button onClick={() => setRevision(value => value + 1)}>
            {en ? 'Try again' : 'Thử lại'}
          </Button>
        </Card>
      )}
    </StableContent>
  );
}

function WritingRoom({
  session,
  en,
  reload,
}: {
  session: Session;
  en: boolean;
  reload: () => void;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const router = useRouter();
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const { attempt } = state;
  const prompt = attempt.prompt;
  usePageTitle(prompt.title);

  const remaining = useServerDeadline(attempt.expiresAt, attempt.serverNow);
  const autoTried = useRef(false);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const restartReq = useRef<AbortController | null>(null);

  const [useAi, setUseAi] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [reloadConfirm, setReloadConfirm] = useState(false);
  const [showCopy, setShowCopy] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showPhrases, setShowPhrases] = useState(false);
  const [showRubric, setShowRubric] = useState(false);

  const expired = remaining === 0 || attempt.status === 'EXPIRED';
  const submitted = attempt.status === 'SUBMITTED';
  const expiredEmpty = expired && !submitted && !state.text.trim() && !attempt.text.trim();
  const blocked =
    expired || submitted || state.submitting || state.pendingSubmit || state.error === 'conflict';

  useEffect(() => () => restartReq.current?.abort(), []);

  async function startFreshAttempt() {
    if (restarting) return;
    setRestarting(true);
    setRestartError(false);
    const controller = new AbortController();
    restartReq.current = controller;
    try {
      const next = await startWriting(prompt.slug, crypto.randomUUID(), controller.signal);
      if (!controller.signal.aborted)
        router.replace('/luyen-viet/lam-bai/?attempt=' + encodeURIComponent(next.id));
    } catch {
      if (!controller.signal.aborted) setRestartError(true);
    } finally {
      if (!controller.signal.aborted) setRestarting(false);
    }
  }

  useEffect(() => {
    if (!state.dirty || state.error || state.submitting || expired || submitted) return;
    const timer = window.setTimeout(() => {
      void session.save().catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state.text, state.dirty, state.error, state.submitting, expired, submitted, session]);

  useEffect(() => {
    if (
      expired &&
      !submitted &&
      !state.submitting &&
      !autoTried.current &&
      (state.text.trim() || attempt.text.trim())
    ) {
      autoTried.current = true;
      setConfirm(false);
      void session.submit(en ? 'en' : 'vi', true).catch(() => {});
    }
  }, [expired, submitted, state.submitting, state.text, attempt.text, en, session]);

  useEffect(() => {
    if (!state.dirty && !state.pendingSubmit && !state.saving && !state.submitting) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state.dirty, state.pendingSubmit, state.saving, state.submitting]);

  function insertPhrase(phrase: string) {
    if (blocked) return;
    const el = editorRef.current;
    const current = state.text;
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const before = current.slice(0, start);
      const after = current.slice(end);
      const needsSpaceBefore = before.length > 0 && !/[\s\n]$/.test(before);
      const needsSpaceAfter = after.length > 0 && !/^[\s\n.,!?;:]/.test(after);
      const inserted = (needsSpaceBefore ? ' ' : '') + phrase + (needsSpaceAfter ? ' ' : ' ');
      const next = before + inserted + after;
      if (next.length <= 10000) {
        session.edit(next);
        const caret = start + inserted.length;
        window.requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(caret, caret);
        });
      }
    } else {
      const next = current.trim() ? `${current.trimEnd()} ${phrase} ` : `${phrase} `;
      if (next.length <= 10000) {
        session.edit(next);
        editorRef.current?.focus();
      }
    }
  }

  const saveStatus = submitted
    ? t('Đã nộp bài viết', 'Writing submitted')
    : state.error
      ? t('Chưa xác nhận lưu', 'Save unconfirmed')
      : state.saving
        ? t('Đang lưu bản nháp…', 'Saving draft…')
        : state.dirty
          ? t('Có thay đổi chưa lưu', 'Unsaved changes')
          : t('Bản nháp đã lưu', 'Draft saved');

  const timerCounting = !submitted && !expired;
  const timerText = submitted
    ? t('Đã nộp', 'Submitted')
    : expired
      ? t('Hết giờ', 'Time ended')
      : `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;

  const timerTone = submitted
    ? 'border-[var(--app-answer-correct-edge)]/45 bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]'
    : expired || remaining <= 60
      ? 'border-danger/50 bg-danger/12 text-danger'
      : remaining <= 300
        ? 'border-[hsl(var(--warning-border))] bg-[hsl(var(--warning-bg))] text-[hsl(var(--warning-text))]'
        : 'border-edge/25 bg-surface text-ink';

  const phraseGroups = PHRASE_GROUPS[prompt.taskType];

  const footerActions =
    !submitted && !expiredEmpty ? (
      <>
        <Button
          size="sm"
          variant="ghost"
          disabled={blocked || state.saving || !state.dirty || Boolean(state.error)}
          onClick={() => {
            void session.save().catch(() => {});
          }}
        >
          <Save size={15} aria-hidden="true" />
          {t('Lưu nháp', 'Save draft')}
        </Button>
        <Button
          size="sm"
          variant="primary"
          disabled={
            state.submitting ||
            state.error === 'conflict' ||
            state.error === 'validation' ||
            state.pendingSubmit ||
            expired ||
            !state.text.trim()
          }
          busy={state.submitting}
          onClick={() => setConfirm(true)}
        >
          <Send size={15} aria-hidden="true" />
          {state.submitting
            ? t('Đang chấm bài…', 'Grading…')
            : t('Nộp bài & chấm điểm', 'Submit & grade')}
        </Button>
      </>
    ) : null;

  return (
    <div className="grid min-w-0 gap-4">
      {/* Top Studio Command Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/luyen-viet/"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-edge/25 bg-surface px-3 text-xs font-semibold text-ink no-underline transition-colors hover:border-edge/55 hover:bg-surface-muted/50"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>{t('Danh sách', 'Catalog')}</span>
          </Link>
          <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-line sm:block" />
          <div className="grid min-w-0 gap-0.5">
            <span className="truncate text-[11px] font-bold uppercase tracking-[0.06em] leading-none text-link">
              {PART_CODE[prompt.taskType]} · {writingTypeLabel(prompt.taskType, en)}
            </span>
            <h1 className="m-0 truncate font-[family-name:var(--app-font-ui)] text-[1.02rem] font-bold leading-tight text-ink sm:text-[1.1rem]">
              <WritingIcon /> {prompt.title}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            role="timer"
            aria-label={t('Thời gian còn lại', 'Time remaining')}
            className={cx(
              'inline-flex h-9 min-w-[5.75rem] shrink-0 items-center justify-center gap-1.5 rounded-[10px] border px-3 text-xs font-bold tabular-nums',
              timerTone
            )}
          >
            <Clock3 size={14} className="shrink-0" aria-hidden="true" />
            {timerCounting ? (
              <>
                <span className="sr-only">{timerText}</span>
                <span aria-hidden="true" className="inline-flex items-center">
                  {timerText.split('').map((ch, idx) => (
                    <span
                      key={idx}
                      className={
                        ch === ':'
                          ? 'inline-block w-[0.35em] text-center'
                          : 'inline-block w-[0.65em] text-center'
                      }
                    >
                      {ch}
                    </span>
                  ))}
                </span>
              </>
            ) : (
              <span>{timerText}</span>
            )}
          </span>
          <button
            type="button"
            aria-pressed={focusMode}
            onClick={() => setFocusMode(v => !v)}
            className={cx(
              'hidden h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition-colors lg:inline-flex',
              focusMode
                ? 'border-link/50 bg-accent/55 text-link'
                : 'border-edge/25 bg-surface text-ink hover:border-edge/55 hover:bg-surface-muted/50'
            )}
          >
            {focusMode ? (
              <Minimize2 size={14} aria-hidden="true" />
            ) : (
              <Maximize2 size={14} aria-hidden="true" />
            )}
            <span>{focusMode ? t('Hiện đề bài', 'Show brief') : t('Tập trung', 'Focus')}</span>
          </button>
        </div>
      </header>

      {/* Main Split-Pane Writer's Desk */}
      <div
        className={cx(
          'grid items-start gap-5',
          focusMode
            ? 'mx-auto w-full max-w-[54rem] grid-cols-1'
            : 'lg:grid-cols-[minmax(19rem,24.5rem)_minmax(0,1fr)]'
        )}
      >
        {/* LEFT PANEL: Task Prompt (always visible) + Interactive Outline & Phrase Bank */}
        {!focusMode && (
          <aside className="grid min-w-0 content-start gap-4">
            {/* Task Prompt Card */}
            <section className="grid gap-3 rounded-[16px] border-2 border-edge bg-surface p-4 shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)] sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.07em] text-ink-muted">
                  <BookOpen size={14} aria-hidden="true" />
                  {t('Yêu cầu đề bài', 'Task prompt')}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-muted/70 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-muted">
                  <FileText size={11} aria-hidden="true" />
                  {prompt.minWords}–{prompt.maxWords} {t('từ', 'words')}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-surface-muted/40 p-4">
                <p
                  lang="en"
                  className="m-0 whitespace-pre-wrap text-[0.96rem] font-medium leading-[1.72] text-ink"
                >
                  {prompt.instructions}
                </p>
              </div>
              {prompt.imageUrl && (
                <div className="overflow-hidden rounded-xl border border-line bg-surface-muted/50 p-2">
                  <img
                    src={prompt.imageUrl}
                    alt={t('Ảnh của đề viết', 'Writing task photo')}
                    className="max-h-64 w-full rounded-lg object-contain"
                  />
                </div>
              )}
            </section>

            {/* Collapsible Linking Phrases Card (collapsed by default) */}
            <section className="overflow-hidden rounded-[16px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)]">
              <button
                type="button"
                aria-expanded={showPhrases}
                onClick={() => setShowPhrases(v => !v)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 bg-transparent px-4 py-3.5 text-left transition-colors hover:bg-surface-muted/45 sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-[0.07em] text-ink-muted">
                    {t('Cụm từ nối & mở ý', 'Linking phrases')}
                  </span>
                  <span className="rounded-md border border-line bg-surface-muted/70 px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-ink-muted">
                    {phraseGroups.reduce((sum, g) => sum + g.phrases.length, 0)}
                  </span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-ink-muted">
                  <span>{showPhrases ? t('Thu gọn', 'Hide') : t('Mở gợi ý', 'Show')}</span>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className={cx('transition-transform duration-150', showPhrases && 'rotate-180')}
                  />
                </span>
              </button>
              <div
                aria-hidden={!showPhrases}
                inert={!showPhrases}
                className={cx(
                  'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
                  showPhrases ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                )}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="grid gap-3 border-t border-line px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
                    <p className="m-0 text-[11.5px] text-ink-muted">
                      {t(
                        'Bấm để chèn trực tiếp vào vị trí con trỏ.',
                        'Click any phrase to insert at cursor.'
                      )}
                    </p>
                    <div className="grid gap-2.5">
                      {phraseGroups.map(group => (
                        <div key={group.labelEn} className="grid gap-1.5">
                          <span className="text-[11.5px] font-semibold text-ink">
                            {en ? group.labelEn : group.labelVi}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {group.phrases.map(phrase => (
                              <button
                                key={phrase}
                                type="button"
                                disabled={blocked}
                                onClick={() => insertPhrase(phrase)}
                                className="cursor-pointer rounded-full border border-link/25 bg-surface px-2.5 py-1 text-xs font-semibold text-link transition-colors hover:border-link hover:bg-accent/45 disabled:cursor-default disabled:opacity-45"
                              >
                                + {phrase}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Collapsible Scoring Rubric Card (collapsed by default) */}
            {prompt.rubric.length > 0 && (
              <section className="overflow-hidden rounded-[16px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)]">
                <button
                  type="button"
                  aria-expanded={showRubric}
                  onClick={() => setShowRubric(v => !v)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 bg-transparent px-4 py-3.5 text-left transition-colors hover:bg-surface-muted/45 sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-[0.07em] text-ink-muted">
                      {t('Tiêu chí chấm điểm', 'Scoring rubric')}
                    </span>
                    <span className="rounded-md border border-line bg-surface-muted/70 px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-ink-muted">
                      0–200
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-ink-muted">
                    <span>{showRubric ? t('Thu gọn', 'Hide') : t('Xem tiêu chí', 'Show')}</span>
                    <ChevronDown
                      size={15}
                      aria-hidden="true"
                      className={cx(
                        'transition-transform duration-150',
                        showRubric && 'rotate-180'
                      )}
                    />
                  </span>
                </button>
                <div
                  aria-hidden={!showRubric}
                  inert={!showRubric}
                  className={cx(
                    'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
                    showRubric ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  )}
                >
                  <div className="min-h-0 overflow-hidden">
                    <ul className="m-0 grid list-none gap-2.5 border-t border-line px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
                      {prompt.rubric.map(item => (
                        <li
                          key={item.key}
                          className="grid gap-1.5 rounded-xl border border-line/85 bg-surface-muted/30 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-[13px] font-bold text-ink">{item.label}</strong>
                            <span className="rounded-full border border-link/25 bg-accent/45 px-2 py-0.5 text-[11px] font-bold tabular-nums text-link">
                              {item.weight}%
                            </span>
                          </div>
                          <div
                            className="h-1 w-full overflow-hidden rounded-full bg-line/65"
                            aria-hidden="true"
                          >
                            <div
                              className="h-full rounded-full bg-action/75"
                              style={{ width: `${Math.min(100, item.weight)}%` }}
                            />
                          </div>
                          <p className="m-0 whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                            {item.description}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}
          </aside>
        )}

        {/* RIGHT PANEL: Editorial Writing Sheet + Grading / Error Panels */}
        <div className="grid min-w-0 content-start gap-4">
          {focusMode && (
            <div className="rounded-xl border border-line bg-surface-muted/45 px-4 py-3 text-xs leading-relaxed text-ink-muted">
              <strong className="mr-1.5 text-ink">{t('Đề bài:', 'Prompt:')}</strong>
              <span lang="en">{prompt.instructions}</span>
            </div>
          )}

          <WritingEditor
            value={state.text}
            onChange={session.edit}
            disabled={blocked}
            maxLength={10000}
            en={en}
            status={saveStatus}
            minWords={prompt.minWords}
            maxWords={prompt.maxWords}
            textareaRef={editorRef}
            footerActions={footerActions}
          />

          {/* Contextual Error / Expiry Alerts (only rendered when actually relevant) */}
          {!submitted && expiredEmpty && (
            <div
              className="grid gap-3 rounded-[14px] border border-[hsl(var(--warning-border))] bg-[hsl(var(--warning-bg))] p-4"
              role="status"
            >
              <h2 className="m-0 text-base font-bold text-ink">
                {t(
                  'Lượt viết này đã hết giờ và chưa có nội dung',
                  'This attempt expired with no saved writing'
                )}
              </h2>
              <p className="m-0 text-ui text-ink-muted">
                {t(
                  'Bạn có thể bắt đầu một lượt mới cho đề này bất cứ lúc nào.',
                  'You can start a fresh attempt for this prompt right away.'
                )}
              </p>
              {restartError && (
                <p role="alert" className="m-0 text-caption text-danger">
                  {t(
                    'Chưa tạo được lượt viết mới. Hãy thử lại.',
                    'Could not start a new attempt. Please try again.'
                  )}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={restarting}
                  busy={restarting}
                  onClick={() => void startFreshAttempt()}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  {restarting
                    ? t('Đang tạo lượt mới…', 'Starting new attempt…')
                    : t('Bắt đầu lượt viết mới', 'Start new attempt')}
                </Button>
                <Link
                  href="/luyen-viet/"
                  className="px-2 text-ui font-semibold text-link underline underline-offset-4"
                >
                  {t('Về danh sách bài viết', 'Back to writing')}
                </Link>
              </div>
            </div>
          )}

          {!submitted && !expiredEmpty && (state.error || expired) && (
            <div
              className="grid gap-2.5 rounded-[14px] border border-danger/35 bg-danger/8 px-4 py-3.5 text-ui text-ink"
              role={state.error ? 'alert' : 'status'}
              aria-live="polite"
            >
              {state.error ? (
                <>
                  <p className="m-0 text-sm">
                    {state.error === 'validation'
                      ? expired
                        ? t(
                            'Không thể nộp: máy chủ chưa có bản nháp hợp lệ trước hạn. Bạn có thể sao chép bài đã viết và bắt đầu lượt mới.',
                            'Submission is unavailable: no valid draft was saved before the deadline. You can copy your writing and start a new attempt.'
                          )
                        : t(
                            'Bản viết chưa được máy chủ chấp nhận. Hãy giữ lại nội dung và kiểm tra trước khi sửa hoặc tải lại.',
                            'The response was not accepted. Keep your text and check it before editing or reloading.'
                          )
                      : state.error === 'conflict'
                        ? t(
                            'Bài đã thay đổi ở phiên khác hoặc không còn được sửa. Giữ bản viết hiện tại trước khi tải lại.',
                            'This attempt changed elsewhere or is no longer editable. Keep your current text before reloading.'
                          )
                        : t(
                            'Chưa xác nhận thao tác. Thử lại sẽ dùng đúng yêu cầu vừa gửi.',
                            'The operation is unconfirmed. Retry will send the same request.'
                          )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {state.error === 'network' && (
                      <Button
                        size="sm"
                        onClick={() => {
                          void (
                            state.pendingSubmit || expired
                              ? session.submit(en ? 'en' : 'vi', expired)
                              : session.save()
                          ).catch(() => {});
                        }}
                      >
                        {t('Thử lại', 'Retry')}
                      </Button>
                    )}
                    <Button size="sm" onClick={() => setShowCopy(value => !value)}>
                      {t('Giữ bản viết hiện tại', 'Keep current writing')}
                    </Button>
                    {state.error === 'validation' && expired ? (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={restarting}
                        onClick={() => void startFreshAttempt()}
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        {t('Bắt đầu lượt mới', 'Start new attempt')}
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => setReloadConfirm(true)}>
                        {t('Tải lại từ máy chủ', 'Reload from server')}
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <p className="m-0 text-sm">
                  {t(
                    'Đã hết thời gian. Hệ thống đang chấm bản nháp đã lưu trước hạn.',
                    'Time has ended. Grading the draft saved before the deadline.'
                  )}
                </p>
              )}
            </div>
          )}

          {/* Post-Submission Evaluation Report */}
          {submitted &&
            (attempt.job?.status === 'COMPLETED' && attempt.job.result ? (
              <WritingResultCard
                result={attempt.job.result}
                en={en}
                restarting={restarting}
                onRestart={() => void startFreshAttempt()}
              />
            ) : (
              <WritingSaved
                attempt={attempt}
                en={en}
                restarting={restarting}
                onRestart={() => void startFreshAttempt()}
              />
            ))}
        </div>
      </div>

      {/* Modals */}
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        ariaLabelledBy="submit-writing-title"
        closeLabel={t('Đóng', 'Close')}
      >
        <div className="grid gap-4 p-6">
          <h2 id="submit-writing-title" className="m-0 pr-8 text-section font-bold">
            {t('Nộp bài viết để chấm điểm?', 'Submit writing for grading?')}
          </h2>
          {confirm && !expired && <TurnHint en={en} />}
          {!expired && (
            <label className="flex items-center gap-2 text-caption">
              <input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)} />
              {t(
                'Chấm AI khi có thể · 1 lượt. Bỏ chọn để chấm cơ bản miễn phí.',
                'Use AI if available · 1 turn. Uncheck for free basic grading.'
              )}
            </label>
          )}
          <p className="m-0 text-ui text-ink-muted">
            {t(
              'Sau khi nộp, bài viết sẽ chuyển sang chế độ chỉ đọc và được chấm điểm theo thang TOEIC Writing (0–200) cùng 4 tiêu chí chi tiết.',
              'Once submitted, your writing becomes read-only and is scored on the TOEIC Writing (0–200) scale across 4 rubric criteria.'
            )}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              {t('Quay lại chỉnh sửa', 'Keep editing')}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setConfirm(false);
                void session.submit(en ? 'en' : 'vi', expired, useAi && !expired).catch(() => {});
              }}
            >
              <Sparkles size={15} aria-hidden="true" />
              {t('Xác nhận nộp bài', 'Confirm submission')}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={showCopy}
        onClose={() => setShowCopy(false)}
        ariaLabelledBy="copy-writing-title"
        closeLabel={t('Đóng', 'Close')}
      >
        <div className="grid gap-4 p-6">
          <h2 id="copy-writing-title" className="m-0 pr-8 text-section font-bold">
            {t('Giữ bản viết hiện tại', 'Keep current writing')}
          </h2>
          <label className="grid gap-2 text-caption">
            {t(
              'Sao chép và lưu riêng bản này trước khi tải lại',
              'Copy and keep this text before reloading'
            )}
            <textarea
              readOnly
              value={state.text}
              onFocus={event => event.target.select()}
              className="h-64 w-full rounded-control border border-edge bg-surface p-3 text-ui text-ink"
            />
          </label>
        </div>
      </Dialog>

      <Dialog
        open={reloadConfirm}
        onClose={() => setReloadConfirm(false)}
        ariaLabelledBy="reload-writing-title"
        closeLabel={t('Đóng', 'Close')}
      >
        <div className="grid gap-4 p-6">
          <h2 id="reload-writing-title" className="m-0 pr-8 text-section font-bold">
            {t('Thay bằng bản đã lưu trên máy chủ?', 'Replace with the saved server copy?')}
          </h2>
          <p className="m-0 text-ui text-ink-muted">
            {t(
              'Phần chưa lưu ở màn hình này sẽ bị thay thế. Hãy sao chép riêng nếu cần giữ lại.',
              'Unsaved text on this screen will be replaced. Copy it first if you need to keep it.'
            )}
          </p>
          <Button onClick={reload}>
            {t('Đã giữ bản viết, tải lại', 'I kept my text — reload')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function WritingResultCard({
  result,
  en,
  restarting,
  onRestart,
}: {
  result: WritingGradingResult;
  en: boolean;
  restarting: boolean;
  onRestart: () => void;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const [copied, setCopied] = useState(false);

  const wordBadgeLabel =
    result.wordCountStatus === 'UNDER'
      ? t('Dưới mức tối thiểu', 'Below minimum')
      : result.wordCountStatus === 'OVER'
        ? t('Vượt mức tối đa', 'Above maximum')
        : t('Đạt chuẩn độ dài', 'Within target range');
  const wordBadgeTone =
    result.wordCountStatus === 'IN_RANGE'
      ? 'success'
      : result.wordCountStatus === 'OVER'
        ? 'danger'
        : 'neutral';

  async function copySample() {
    if (!result.improvedSample) return;
    try {
      await navigator.clipboard.writeText(result.improvedSample);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-labelledby="writing-result-heading"
      className="grid gap-5 rounded-[16px] border-2 border-edge bg-surface p-5 shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)] sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent" size="md">
              <Award size={14} aria-hidden="true" />
              CEFR {result.cefrLevel}
            </Badge>
            <Badge tone={result.gradingMode === 'ai' ? 'success' : 'neutral'} size="md">
              {result.gradingMode === 'ai' ? 'AI Grader' : 'Heuristic'}
            </Badge>
            <Badge tone={wordBadgeTone} size="md">
              {result.wordCount} {t('từ', 'words')} · {wordBadgeLabel}
            </Badge>
            {result.pointsAwarded > 0 && (
              <Badge tone="success" size="md">
                +{result.pointsAwarded} {t('điểm', 'pts')}
              </Badge>
            )}
          </div>
          <h2 id="writing-result-heading" className="m-0 text-section font-bold">
            {t('Phiếu chấm điểm TOEIC Writing', 'TOEIC Writing evaluation')}
          </h2>
        </div>

        <div className="rounded-xl border-2 border-edge bg-surface-muted/50 px-5 py-3 text-center">
          <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            TOEIC Score
          </p>
          <p className="m-0 mt-0.5 text-[2.2rem] font-extrabold leading-none tabular-nums text-link">
            {result.overallScore}
            <span className="text-sm font-medium text-ink-muted">/200</span>
          </p>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { label: t('Hoàn thành yêu cầu (Task)', 'Task completion'), value: result.taskScore },
          { label: t('Ngữ pháp (Grammar)', 'Grammar'), value: result.grammarScore },
          { label: t('Từ vựng (Vocabulary)', 'Vocabulary'), value: result.vocabularyScore },
          {
            label: t('Bố cục & mạch lạc (Organization)', 'Organization'),
            value: result.organizationScore,
          },
        ].map(metric => (
          <div
            key={metric.label}
            className="rounded-xl border border-line bg-surface-muted/30 p-3.5"
          >
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-ink">{metric.label}</span>
              <strong className="text-sm tabular-nums text-ink">{metric.value}/100</strong>
            </div>
            <ProgressBar value={metric.value} max={100} aria-label={metric.label} />
          </div>
        ))}
      </div>

      {result.feedbackVi && (
        <div className="rounded-xl border border-line bg-surface-muted/30 p-4">
          <h3 className="mb-1.5 mt-0 text-sm font-bold text-ink">
            {t('Nhận xét tổng quan', 'Overall feedback')}
          </h3>
          <p lang="vi" className="m-0 whitespace-pre-wrap text-[0.94rem] leading-relaxed text-ink">
            {result.feedbackVi}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {result.strengthsVi.length > 0 && (
          <div className="rounded-xl border border-[var(--app-answer-correct-edge)]/40 bg-[var(--app-answer-correct-bg)]/55 p-4">
            <h3 className="mb-2 mt-0 flex items-center gap-1.5 text-sm font-bold text-[var(--app-answer-correct-ink)]">
              <CheckCircle2 size={16} aria-hidden="true" />
              {t('Điểm mạnh', 'Strengths')}
            </h3>
            <ul lang="vi" className="m-0 grid list-disc gap-1.5 pl-5 text-ui text-ink">
              {result.strengthsVi.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        {result.improvementsVi.length > 0 && (
          <div className="rounded-xl border border-[hsl(var(--warning-border))] bg-[hsl(var(--warning-bg))]/60 p-4">
            <h3 className="mb-2 mt-0 flex items-center gap-1.5 text-sm font-bold text-[hsl(var(--warning-text))]">
              <Lightbulb size={16} aria-hidden="true" />
              {t('Cần cải thiện', 'Areas to improve')}
            </h3>
            <ul lang="vi" className="m-0 grid list-disc gap-1.5 pl-5 text-ui text-ink">
              {result.improvementsVi.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {result.improvedSample && (
        <div className="rounded-xl border-2 border-link/30 bg-accent/20 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="m-0 flex items-center gap-1.5 text-sm font-bold text-link">
              <Sparkles size={15} aria-hidden="true" />
              {t('Bài mẫu nâng cấp (Band cao)', 'Upgraded high-score sample')}
            </h3>
            <button
              type="button"
              onClick={() => void copySample()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
            >
              {copied ? (
                <Check size={13} aria-hidden="true" />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              {copied ? t('Đã chép', 'Copied') : t('Chép bài mẫu', 'Copy sample')}
            </button>
          </div>
          <p lang="en" className="m-0 whitespace-pre-wrap text-[0.98rem] leading-[1.75] text-ink">
            {result.improvedSample}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <Link
          href="/luyen-viet/"
          className="text-ui font-semibold text-link underline underline-offset-4"
        >
          {t('← Về danh sách bài viết', '← Back to catalog')}
        </Link>
        <Button
          variant="primary"
          size="sm"
          disabled={restarting}
          busy={restarting}
          onClick={onRestart}
        >
          <RotateCcw size={15} aria-hidden="true" />
          {restarting
            ? t('Đang mở lượt mới…', 'Starting new attempt…')
            : t('Viết lại đề này', 'Try this prompt again')}
        </Button>
      </div>
    </section>
  );
}

function WritingSaved({
  attempt,
  en,
  restarting,
  onRestart,
}: {
  attempt: WritingAttempt;
  en: boolean;
  restarting: boolean;
  onRestart: () => void;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  return (
    <div className="grid gap-3 rounded-[14px] border border-line bg-accent/25 p-5" role="status">
      <strong className="text-base">{t('Đã lưu bài viết của bạn', 'Your writing is saved')}</strong>
      <p className="m-0 text-ui text-ink-muted">
        {attempt.job?.status === 'FAILED'
          ? t(
              'Chưa hoàn tất chấm điểm cho lượt này. Bài viết vẫn được lưu trong lịch sử.',
              'Grading did not finish for this attempt. Your writing is still saved in history.'
            )
          : t(
              'Bài viết đã được lưu trong lịch sử luyện tập của bạn.',
              'Your response has been saved in your practice history.'
            )}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant="primary"
          disabled={restarting}
          busy={restarting}
          onClick={onRestart}
        >
          <RotateCcw size={15} aria-hidden="true" />
          {t('Viết lượt mới', 'Start new attempt')}
        </Button>
        <Link
          href="/luyen-viet/"
          className="text-ui font-semibold text-link underline underline-offset-4"
        >
          {t('Về danh sách bài viết', 'Back to writing')}
        </Link>
      </div>
    </div>
  );
}
