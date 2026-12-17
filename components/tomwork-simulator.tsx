'use client';

import { Award, Info, Play, RefreshCw, UserCheck } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { cx } from '../lib/ui-variants';
import {
  industryLabel,
  loadWorkplaceScenarios,
  respondWorkplaceSession,
  startWorkplaceSession,
  type ScenarioView,
  type SessionDetail,
  type WorkplaceIndustry,
} from '../lib/workplace-api';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { usePremiumPrompt } from './premium-prompt';
import { useProgress } from './progress-provider';
import { ChatComposer } from './tomwork/chat-composer';
import { ChatMessageStream } from './tomwork/chat-message-stream';
import { ScenarioRail } from './tomwork/scenario-rail';
import {
  avatarToneByIndustry,
  industries,
  initialsFor,
  scoreToneClass,
} from './tomwork/tomwork-shared';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ListSkeleton } from './ui/loading-skeleton';
import { PageContainer } from './ui/page-container';
import { WorkIcon } from './ui/page-icons';
import { usePageTitle } from './ui-text';
import { useContentAccess } from './use-content-access';

export function TomWorkSimulator() {
  const { user } = useProgress();
  const access = useContentAccess(user?.id);
  const { preferences } = usePreferences();
  const showLogin = useAuthModal();
  const promptPremium = usePremiumPrompt();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);

  usePageTitle(t('TomWork · Thực chiến tiếng Anh công sở', 'TomWork · Workplace English Roleplay'));

  const [industry, setIndustry] = useState<WorkplaceIndustry | 'ALL'>('ALL');
  const [aiAvailable, setAiAvailable] = useState(false);
  const [scenarios, setScenarios] = useState<ScenarioView[]>([]);
  const [scenariosLoading, setScenariosLoading] = useState(true);
  const [scenariosError, setScenariosError] = useState('');
  const [version, setVersion] = useState(0);

  const pendingReply = useRef<{ input: string; id: string } | null>(null);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [actionError, setActionError] = useState('');
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [showBrief, setShowBrief] = useState(true);
  const [collapsedCoach, setCollapsedCoach] = useState<Record<string, boolean>>({});

  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionControllerRef = useRef<AbortController | null>(null);
  const chatStreamRef = useRef<HTMLDivElement>(null);
  const chatRoomRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    return () => {
      actionControllerRef.current?.abort();
      if (copyTimer.current) clearTimeout(copyTimer.current);
      if (focusTimer.current) clearTimeout(focusTimer.current);
    };
  }, []);

  // Load workplace scenarios only on mount, industry filter change, or explicit user refresh.
  useEffect(() => {
    const controller = new AbortController();
    setScenariosLoading(true);
    setScenariosError('');
    loadWorkplaceScenarios(industry, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        setAiAvailable(data.aiAvailable);
        setScenarios(data.items);
        setSelectedSlug(prev => {
          if (prev && data.items.some(item => item.slug === prev)) return prev;
          return data.items[0]?.slug ?? '';
        });
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setScenariosError(
            cause instanceof Error
              ? cause.message
              : t('Chưa tải được danh sách tình huống.', 'Could not load workplace scenarios.')
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setScenariosLoading(false);
      });
    return () => controller.abort();
  }, [industry, version]);

  const selectedScenario =
    (session && session.scenario.slug === selectedSlug ? session.scenario : null) ??
    scenarios.find(s => s.slug === selectedSlug && !access.locked(s.id)) ??
    scenarios.find(s => !access.locked(s.id)) ??
    null;

  const activeSession =
    session && selectedScenario && session.scenario.slug === selectedScenario.slug ? session : null;

  // Smooth auto-scroll strictly inside the chat stream container (never hijack window scroll)
  useEffect(() => {
    if (!activeSession) return;
    const container = chatStreamRef.current;
    if (!container) return;
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({ top: container.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [activeSession?.id, activeSession?.turns.length, sending]);

  function handleSelectScenario(item: ScenarioView) {
    if (access.locked(item.id)) {
      return promptPremium('workplace', item.title, undefined, {
        contentId: item.id,
        onUnlocked: () => setSelectedSlug(item.slug),
      });
    }
    actionControllerRef.current?.abort();
    actionControllerRef.current = null;
    setStarting(false);
    setSending(false);
    setActionError('');
    setSelectedSlug(item.slug);
    if (session && session.scenario.slug !== item.slug) {
      setSession(null);
      setShowBrief(true);
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      chatRoomRef.current?.scrollIntoView({
        behavior: reduce ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  }

  async function handleStartRoleplay(slug: string) {
    const scenario = scenarios.find(s => s.slug === slug);
    if (scenario && access.locked(scenario.id)) {
      return promptPremium('workplace', scenario.title, undefined, { contentId: scenario.id });
    }
    if (!user) {
      showLogin();
      return;
    }
    if (starting) return;

    actionControllerRef.current?.abort();
    const controller = new AbortController();
    actionControllerRef.current = controller;

    setStarting(true);
    setActionError('');
    setReplyText('');
    try {
      const created = await startWorkplaceSession(slug, controller.signal);
      if (controller.signal.aborted) return;
      setSession(created);
      setSelectedSlug(created.scenario.slug);
      setShowBrief(false);
      setCollapsedCoach({});
      if (focusTimer.current) clearTimeout(focusTimer.current);
      focusTimer.current = setTimeout(() => {
        focusTimer.current = null;
        inputRef.current?.focus({ preventScroll: true });
      }, 60);
    } catch (cause) {
      if (controller.signal.aborted) return;
      setActionError(
        cause instanceof Error
          ? cause.message
          : t('Không thể khởi tạo phiên hội thoại.', 'Could not start session.')
      );
    } finally {
      if (actionControllerRef.current === controller) {
        actionControllerRef.current = null;
        setStarting(false);
      }
    }
  }

  async function submitReply(finish = false) {
    if (!activeSession || sending || activeSession.status !== 'ACTIVE') return;
    const message = replyText.trim();
    if (!message) {
      setActionError(
        t(
          'Hãy nhập câu trả lời tiếng Anh của bạn trước khi gửi.',
          'Type your English workplace response first.'
        )
      );
      return;
    }

    actionControllerRef.current?.abort();
    const controller = new AbortController();
    actionControllerRef.current = controller;

    setSending(true);
    setActionError('');
    try {
      const input = JSON.stringify([activeSession.id, message, finish]);
      if (pendingReply.current?.input !== input)
        pendingReply.current = { input, id: crypto.randomUUID() };
      const updated = await respondWorkplaceSession(
        activeSession.id,
        { message, finish, requestId: pendingReply.current.id },
        controller.signal
      );
      if (controller.signal.aborted) return;
      pendingReply.current = null;
      setSession(updated.session);
      setReplyText('');
    } catch (cause) {
      if (controller.signal.aborted) return;
      setActionError(
        cause instanceof Error
          ? cause.message
          : t('Chưa gửi được phản hồi.', 'Could not send response.')
      );
    } finally {
      if (actionControllerRef.current === controller) {
        actionControllerRef.current = null;
        setSending(false);
      }
    }
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault();
    void submitReply(false);
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submitReply(false);
    }
  }

  function insertPhrase(phrase: string) {
    setReplyText(prev => (prev.trim() ? `${prev.trim()} ${phrase}` : phrase));
    inputRef.current?.focus({ preventScroll: true });
  }

  async function copyBetterVersion(turnId: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTurnId(turnId);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => {
        copyTimer.current = null;
        setCopiedTurnId(null);
      }, 2000);
    } catch {
      setCopiedTurnId(null);
    }
  }

  const lastUserTurnId = activeSession
    ? [...activeSession.turns].reverse().find(turn => turn.speaker === 'USER')?.id
    : undefined;

  return (
    <PageContainer variant="wide" className="grid gap-2.5 py-1.5 sm:py-2">
      {/* Compact Command Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 pr-11">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="shrink-0 text-2xl">
            <WorkIcon />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="m-0 text-[1.15rem] font-bold leading-tight text-ink sm:text-[1.28rem]">
                {t('TomWork · Chat công sở', 'TomWork · Workplace Chat')}
              </h1>
              <span
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                  aiAvailable
                    ? 'border-[var(--app-answer-correct-edge)]/40 bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]'
                    : 'border-link/30 bg-accent/45 text-link'
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'h-1.5 w-1.5 rounded-full',
                    aiAvailable ? 'bg-[var(--app-answer-correct-edge)]' : 'bg-action'
                  )}
                />
                {aiAvailable
                  ? t('AI Roleplay', 'AI Roleplay')
                  : t('Executive Coach', 'Executive Coach')}
              </span>
            </div>
            <p className="m-0 text-caption text-ink-muted">
              {t(
                'Nhập vai chat tiếng Anh với đối tác — chấm điểm Độ rõ ràng, Giọng điệu & Từ vựng ngay từng tin nhắn.',
                'Chat live in realistic business scenarios with instant Clarity, Tone, and Vocab coaching.'
              )}
            </p>
          </div>
        </div>

        <Button
          size="sm"
          variant="ghost"
          onClick={() => setVersion(v => v + 1)}
          disabled={scenariosLoading}
        >
          <RefreshCw
            size={15}
            className={scenariosLoading ? 'animate-spin motion-reduce:animate-none' : undefined}
            aria-hidden="true"
          />
          {t('Làm mới', 'Refresh')}
        </Button>
      </header>

      {/* Lightweight Industry Filter Strip */}
      <div
        className="notebook-scroll flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        role="group"
        aria-label={t('Lọc theo ngành nghề', 'Filter by industry')}
      >
        {industries.map(ind => {
          const active = industry === ind;
          return (
            <button
              key={ind}
              type="button"
              aria-pressed={active}
              onClick={() => setIndustry(ind)}
              className={cx(
                'inline-flex min-h-[30px] shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                active
                  ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                  : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
              )}
            >
              {ind === 'ALL' ? t('Tất cả', 'All') : industryLabel(ind, en)}
            </button>
          );
        })}
      </div>

      {scenariosLoading && scenarios.length === 0 ? (
        <ListSkeleton kind="cards" count={2} />
      ) : scenariosError ? (
        <Card
          padding="lg"
          className="grid min-h-48 content-center justify-items-center gap-3 text-center"
        >
          <p role="alert" className="m-0 text-danger">
            {scenariosError}
          </p>
          <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button>
        </Card>
      ) : (
        <div className="grid overflow-hidden rounded-[18px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)] lg:h-[clamp(34rem,calc(100dvh-11rem),52rem)] lg:grid-cols-[minmax(17rem,21rem)_minmax(0,1fr)]">
          <ScenarioRail
            scenarios={scenarios}
            selectedSlug={selectedSlug}
            en={en}
            isLocked={access.locked}
            onSelect={handleSelectScenario}
          />

          <section
            ref={chatRoomRef}
            className="flex min-h-[28rem] min-w-0 flex-col bg-surface lg:min-h-0"
          >
            {selectedScenario ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0">
                      <span
                        aria-hidden="true"
                        className={cx(
                          'inline-grid h-10 w-10 place-items-center rounded-full border text-sm font-extrabold tracking-tight',
                          avatarToneByIndustry[selectedScenario.industry]
                        )}
                      >
                        {initialsFor(selectedScenario.rolePartner)}
                      </span>
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface bg-[var(--app-answer-correct-edge)]"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="m-0 truncate text-[0.98rem] font-bold leading-tight text-ink">
                          {selectedScenario.rolePartner}
                        </h2>
                        <span className="rounded-md border border-edge/16 bg-surface-muted px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink-muted">
                          {selectedScenario.difficulty}
                        </span>
                        <span className="hidden text-caption text-ink-muted sm:inline">·</span>
                        <span className="hidden truncate text-caption font-medium text-ink-muted sm:inline">
                          {selectedScenario.title}
                        </span>
                      </div>
                      <p className="m-0 mt-0.5 truncate text-[12px] text-ink-muted">
                        {t('Vai của bạn:', 'You:')}{' '}
                        <strong className="font-semibold text-ink">
                          {selectedScenario.roleUser}
                        </strong>
                        {activeSession && (
                          <span className="tabular-nums">
                            {' · '}
                            {activeSession.status === 'COMPLETED'
                              ? t('Đã hoàn thành', 'Completed')
                              : t(
                                  `Lượt ${activeSession.turnCount}/${activeSession.maxTurns}`,
                                  `Turn ${activeSession.turnCount}/${activeSession.maxTurns}`
                                )}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeSession && activeSession.avgScore > 0 && (
                      <span
                        className={cx(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums',
                          scoreToneClass(activeSession.avgScore)
                        )}
                        title={t('Điểm trung bình phiên', 'Session average score')}
                      >
                        <Award size={13} aria-hidden="true" />
                        {activeSession.avgScore}/100
                      </span>
                    )}
                    <button
                      type="button"
                      aria-expanded={showBrief}
                      onClick={() => setShowBrief(v => !v)}
                      className={cx(
                        'inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors',
                        showBrief
                          ? 'border-link/35 bg-accent/45 text-link'
                          : 'border-line bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
                      )}
                    >
                      <Info size={14} aria-hidden="true" />
                      {t('Bối cảnh', 'Brief')}
                    </button>
                    <Button
                      variant={activeSession ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={starting}
                      busy={starting}
                      onClick={() => void handleStartRoleplay(selectedScenario.slug)}
                    >
                      <Play size={14} aria-hidden="true" />
                      {starting
                        ? t('Đang mở…', 'Starting…')
                        : activeSession
                          ? t('Chat mới', 'New chat')
                          : t('Bắt đầu chat', 'Start chat')}
                    </Button>
                  </div>
                </div>

                {showBrief && (
                  <div className="notebook-scroll grid max-h-36 gap-1.5 overflow-y-auto border-b border-line bg-surface-muted/55 px-4 py-2.5 text-[13px] leading-relaxed sm:px-5">
                    <p className="m-0 text-ink-muted">
                      <strong className="text-ink">{t('Bối cảnh:', 'Context:')}</strong>{' '}
                      {selectedScenario.situationVi}
                    </p>
                    <p className="m-0 flex items-start gap-1.5 text-ink">
                      <UserCheck
                        size={15}
                        className="mt-0.5 shrink-0 text-link"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>{t('Mục tiêu:', 'Goal:')}</strong> {selectedScenario.goalVi}
                      </span>
                    </p>
                  </div>
                )}

                {actionError && (
                  <div
                    className="border-b border-danger/30 bg-danger/10 px-4 py-2.5 text-xs font-medium text-danger sm:px-5"
                    role="alert"
                  >
                    {actionError}
                  </div>
                )}

                <ChatMessageStream
                  scenario={selectedScenario}
                  activeSession={activeSession}
                  lastUserTurnId={lastUserTurnId}
                  collapsedCoach={collapsedCoach}
                  copiedTurnId={copiedTurnId}
                  sending={sending}
                  starting={starting}
                  signedIn={Boolean(user)}
                  en={en}
                  streamRef={chatStreamRef}
                  onToggleCoach={(turnId, currentlyOpen) =>
                    setCollapsedCoach(prev => ({ ...prev, [turnId]: currentlyOpen }))
                  }
                  onCopyBetterVersion={(turnId, text) => void copyBetterVersion(turnId, text)}
                  onStartRoleplay={slug => void handleStartRoleplay(slug)}
                />

                {activeSession && (
                  <ChatComposer
                    scenario={selectedScenario}
                    activeSession={activeSession}
                    replyText={replyText}
                    sending={sending}
                    aiAvailable={aiAvailable}
                    en={en}
                    inputRef={inputRef}
                    onReplyChange={setReplyText}
                    onInsertPhrase={insertPhrase}
                    onSubmitForm={handleFormSubmit}
                    onKeyDown={handleComposerKeyDown}
                    onSendAndFinish={() => void submitReply(true)}
                    onPracticeAgain={() => void handleStartRoleplay(selectedScenario.slug)}
                  />
                )}
              </>
            ) : (
              <div className="grid flex-1 place-items-center p-8 text-center text-ui text-ink-muted">
                {t(
                  'Chọn một tình huống công sở bên trái để bắt đầu trò chuyện.',
                  'Select a workplace scenario on the left to start chatting.'
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </PageContainer>
  );
}
