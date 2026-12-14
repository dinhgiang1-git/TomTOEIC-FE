'use client';

import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Flag,
  History,
  Info,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { cx } from '../lib/ui-variants';
import {
  industryLabel,
  loadMyWorkplaceSessions,
  loadWorkplaceScenarios,
  loadWorkplaceSession,
  respondWorkplaceSession,
  startWorkplaceSession,
  type ScenarioView,
  type SessionDetail,
  type SessionSummary,
  type WorkplaceIndustry,
} from '../lib/workplace-api';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { ListSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';
import { usePageTitle } from './ui-text';

const industries: Array<WorkplaceIndustry | 'ALL'> = [
  'ALL',
  'IT',
  'FINANCE',
  'MARKETING',
  'LOGISTICS',
  'INTERVIEW',
  'MEETING',
];

const avatarToneByIndustry: Record<WorkplaceIndustry, string> = {
  IT: 'bg-[light-dark(#e3ecff,#23304d)] text-[light-dark(#2447a6,#9ec0ff)] border-[light-dark(#c2d6ff,#334873)]',
  FINANCE: 'bg-[light-dark(#e3f5ea,#1c3b2c)] text-[light-dark(#15643c,#82dca8)] border-[light-dark(#b7e4c9,#2b5a42)]',
  MARKETING: 'bg-[light-dark(#f2ecfe,#31254d)] text-[light-dark(#5c3d99,#cbb8ff)] border-[light-dark(#d8cafc,#493873)]',
  LOGISTICS: 'bg-[light-dark(#fef4d6,#423316)] text-[light-dark(#925d0c,#f6d57a)] border-[light-dark(#f5dfa0,#664f22)]',
  INTERVIEW: 'bg-[light-dark(#fdebf1,#472231)] text-[light-dark(#9d2852,#f5a3be)] border-[light-dark(#f6cad8,#6b3349)]',
  MEETING: 'bg-[light-dark(#e6f4f7,#1c3840)] text-[light-dark(#146070,#86d5e6)] border-[light-dark(#bfe2ea,#2c5661)]',
};

function initialsFor(role: string): string {
  const words = role
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 0 && !['of', 'and', 'the', 'at'].includes(w.toLowerCase()));
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return 'AI';
}

function scoreToneClass(score: number): string {
  if (score >= 80) {
    return 'border-[var(--app-answer-correct-edge)]/45 bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]';
  }
  if (score >= 60) {
    return 'border-link/35 bg-accent/50 text-link';
  }
  return 'border-[hsl(var(--warning-border))] bg-[hsl(var(--warning-bg))] text-[hsl(var(--warning-text))]';
}

export function TomWorkSimulator() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const showLogin = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);

  usePageTitle(t('TomWork · Thực chiến tiếng Anh công sở', 'TomWork · Workplace English Roleplay'));

  const [industry, setIndustry] = useState<WorkplaceIndustry | 'ALL'>('ALL');
  const [aiAvailable, setAiAvailable] = useState(false);
  const [scenarios, setScenarios] = useState<ScenarioView[]>([]);
  const [scenariosLoading, setScenariosLoading] = useState(true);
  const [scenariosError, setScenariosError] = useState('');
  const [version, setVersion] = useState(0);

  const [selectedSlug, setSelectedSlug] = useState('');
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [sessionsHistory, setSessionsHistory] = useState<SessionSummary[]>([]);
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [actionError, setActionError] = useState('');
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [showBrief, setShowBrief] = useState(true);
  const [collapsedCoach, setCollapsedCoach] = useState<Record<string, boolean>>({});
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  // Load workplace scenarios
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
            cause instanceof Error ? cause.message : t('Chưa tải được danh sách tình huống.', 'Could not load workplace scenarios.'),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setScenariosLoading(false);
      });
    return () => controller.abort();
  }, [industry, version]);

  // Load past sessions when signed in
  useEffect(() => {
    if (!ready || !user) {
      setSessionsHistory([]);
      return;
    }
    const controller = new AbortController();
    loadMyWorkplaceSessions(20, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setSessionsHistory(data.items);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => controller.abort();
  }, [ready, user?.id, version]);

  const selectedScenario =
    (session && session.scenario.slug === selectedSlug ? session.scenario : null) ??
    scenarios.find(s => s.slug === selectedSlug) ??
    null;

  const activeSession = session && selectedScenario && session.scenario.slug === selectedScenario.slug ? session : null;

  // Smooth auto-scroll chat stream when new messages arrive or typing begins
  useEffect(() => {
    if (!activeSession) return;
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeSession?.id, activeSession?.turns.length, sending]);

  async function handleStartRoleplay(slug: string) {
    if (!user) {
      showLogin();
      return;
    }
    if (starting) return;
    setStarting(true);
    setActionError('');
    setReplyText('');
    try {
      const created = await startWorkplaceSession(slug);
      setSession(created);
      setSelectedSlug(created.scenario.slug);
      setShowBrief(false);
      setCollapsedCoach({});
      setVersion(v => v + 1);
      setTimeout(() => inputRef.current?.focus(), 60);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t('Không thể khởi tạo phiên hội thoại.', 'Could not start session.'));
    } finally {
      setStarting(false);
    }
  }

  async function handleResumeSession(sessionId: string) {
    if (starting || sending) return;
    setStarting(true);
    setActionError('');
    try {
      const loaded = await loadWorkplaceSession(sessionId);
      setSession(loaded);
      setSelectedSlug(loaded.scenario.slug);
      setShowBrief(false);
      setCollapsedCoach({});
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t('Không mở được phiên hội thoại này.', 'Could not open session.'));
    } finally {
      setStarting(false);
    }
  }

  async function submitReply(finish = false) {
    if (!activeSession || sending || activeSession.status !== 'ACTIVE') return;
    const message = replyText.trim();
    if (!message) {
      setActionError(t('Hãy nhập câu trả lời tiếng Anh của bạn trước khi gửi.', 'Type your English workplace response first.'));
      return;
    }
    setSending(true);
    setActionError('');
    try {
      const updated = await respondWorkplaceSession(activeSession.id, { message, finish });
      setSession(updated.session);
      setReplyText('');
      setVersion(v => v + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t('Chưa gửi được phản hồi.', 'Could not send response.'));
    } finally {
      setSending(false);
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
    inputRef.current?.focus();
  }

  async function copyBetterVersion(turnId: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTurnId(turnId);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedTurnId(null), 2000);
    } catch {
      setCopiedTurnId(null);
    }
  }

  const formatTime = (iso: string) =>
    new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(iso));

  const formatShortDate = (iso: string) =>
    new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(iso));

  const lastUserTurnId = activeSession
    ? [...activeSession.turns].reverse().find(turn => turn.speaker === 'USER')?.id
    : undefined;

  return (
    <PageContainer variant="wide" className="grid gap-3.5 py-2 sm:py-3">
      {/* Compact Command Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 pr-11">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="inline-grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-edge/20 bg-surface text-link shadow-[1px_2px_0_color-mix(in_srgb,var(--nh-shadow-color)_12%,transparent)]">
            <Briefcase size={18} aria-hidden="true" />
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
                    : 'border-link/30 bg-accent/45 text-link',
                )}
              >
                <span aria-hidden="true" className={cx('h-1.5 w-1.5 rounded-full', aiAvailable ? 'bg-[var(--app-answer-correct-edge)]' : 'bg-action')} />
                {aiAvailable ? t('AI Roleplay', 'AI Roleplay') : t('Executive Coach', 'Executive Coach')}
              </span>
            </div>
            <p className="m-0 text-caption text-ink-muted">
              {t(
                'Nhập vai chat tiếng Anh với đối tác — chấm điểm Độ rõ ràng, Giọng điệu & Từ vựng ngay từng tin nhắn.',
                'Chat live in realistic business scenarios with instant Clarity, Tone, and Vocab coaching.',
              )}
            </p>
          </div>
        </div>

        <Button size="sm" variant="ghost" onClick={() => setVersion(v => v + 1)} disabled={scenariosLoading}>
          <RefreshCw size={15} className={scenariosLoading ? 'animate-spin motion-reduce:animate-none' : undefined} aria-hidden="true" />
          {t('Làm mới', 'Refresh')}
        </Button>
      </header>

      {/* Lightweight Industry Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('Lọc theo ngành nghề', 'Filter by industry')}>
        {industries.map(ind => {
          const active = industry === ind;
          return (
            <button
              key={ind}
              type="button"
              aria-pressed={active}
              onClick={() => setIndustry(ind)}
              className={cx(
                'inline-flex min-h-[30px] cursor-pointer items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                active
                  ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                  : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink',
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
        <Card padding="lg" className="grid min-h-48 content-center justify-items-center gap-3 text-center">
          <p role="alert" className="m-0 text-danger">{scenariosError}</p>
          <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button>
        </Card>
      ) : (
        /* Unified Split-Pane Messenger Shell */
        <div className="grid overflow-hidden rounded-[18px] border-[1.5px] border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)] lg:h-[min(calc(100dvh-13.5rem),50rem)] lg:min-h-[36rem] lg:grid-cols-[minmax(17rem,21rem)_minmax(0,1fr)]">
          {/* LEFT RAIL: Contacts / Scenarios + Recent Chats */}
          <aside className="flex min-h-0 flex-col border-b border-line bg-surface-muted/40 lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink-muted">
                {t('Tình huống nhập vai', 'Scenarios')}
              </span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-line bg-surface px-1.5 text-[11px] font-bold tabular-nums text-ink-muted">
                {scenarios.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain">
              <div className="divide-y divide-line/70" aria-label={t('Chọn tình huống', 'Choose scenario')}>
                {scenarios.map(item => {
                  const selected = item.slug === selectedSlug;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedSlug(item.slug);
                        if (session && session.scenario.slug !== item.slug) {
                          setSession(null);
                          setShowBrief(true);
                        }
                      }}
                      aria-current={selected ? 'true' : undefined}
                      className={cx(
                        'relative flex w-full cursor-pointer items-start gap-3 border-0 px-3.5 py-3 text-left font-inherit transition-colors',
                        selected
                          ? 'bg-accent/55 text-ink'
                          : 'bg-transparent text-ink hover:bg-surface/80',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cx(
                          'mt-0.5 inline-grid h-9 w-9 shrink-0 place-items-center rounded-full border text-xs font-extrabold tracking-tight',
                          avatarToneByIndustry[item.industry],
                        )}
                      >
                        {initialsFor(item.rolePartner)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-ink">{item.rolePartner}</span>
                          <span className="shrink-0 rounded border border-edge/18 bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink-muted">
                            {item.difficulty}
                          </span>
                        </div>
                        <p className="m-0 mt-0.5 truncate text-[13px] font-semibold text-ink">{item.title}</p>
                        <p className="m-0 mt-0.5 truncate text-[11.5px] text-ink-muted">{item.titleVi}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {user && sessionsHistory.length > 0 && (
                <section aria-labelledby="tomwork-history-heading" className="border-t border-line">
                  <div className="flex items-center gap-1.5 bg-surface-muted/60 px-4 py-2">
                    <History size={13} className="text-ink-muted" aria-hidden="true" />
                    <h2 id="tomwork-history-heading" className="m-0 text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink-muted">
                      {t('Đoạn chat gần đây', 'Recent chats')}
                    </h2>
                  </div>
                  <div className="divide-y divide-line/60">
                    {sessionsHistory.slice(0, 8).map(item => {
                      const isCurrent = activeSession?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void handleResumeSession(item.id)}
                          className={cx(
                            'flex w-full cursor-pointer items-center justify-between gap-2.5 border-0 px-3.5 py-2.5 text-left font-inherit transition-colors',
                            isCurrent ? 'bg-accent/40 text-ink' : 'bg-transparent text-ink hover:bg-surface/75',
                          )}
                        >
                          <div className="min-w-0">
                            <p className="m-0 truncate text-xs font-bold text-ink">{item.scenarioTitle}</p>
                            <p className="m-0 mt-0.5 text-[11px] tabular-nums text-ink-muted">
                              {item.turnCount}/{item.maxTurns} {t('lượt', 'turns')} · {formatShortDate(item.updatedAt)}
                            </p>
                          </div>
                          <span
                            className={cx(
                              'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums',
                              item.avgScore > 0
                                ? scoreToneClass(item.avgScore)
                                : 'border-line bg-surface text-ink-muted',
                            )}
                          >
                            {item.avgScore > 0 ? item.avgScore : item.status === 'ACTIVE' ? t('Mở', 'Live') : '—'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </aside>

          {/* RIGHT PANE: Real Workplace Chat Room */}
          <section className="flex min-h-[34rem] min-w-0 flex-col bg-surface lg:min-h-0">
            {selectedScenario ? (
              <>
                {/* Sticky Chat Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0">
                      <span
                        aria-hidden="true"
                        className={cx(
                          'inline-grid h-10 w-10 place-items-center rounded-full border text-sm font-extrabold tracking-tight',
                          avatarToneByIndustry[selectedScenario.industry],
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
                        {t('Vai của bạn:', 'You:')} <strong className="font-semibold text-ink">{selectedScenario.roleUser}</strong>
                        {activeSession && (
                          <span className="tabular-nums">
                            {' · '}
                            {activeSession.status === 'COMPLETED'
                              ? t('Đã hoàn thành', 'Completed')
                              : t(`Lượt ${activeSession.turnCount}/${activeSession.maxTurns}`, `Turn ${activeSession.turnCount}/${activeSession.maxTurns}`)}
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
                          scoreToneClass(activeSession.avgScore),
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
                          : 'border-line bg-surface text-ink-muted hover:border-edge/45 hover:text-ink',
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

                {/* Collapsible Mission Brief Strip */}
                {showBrief && (
                  <div className="grid gap-1.5 border-b border-line bg-surface-muted/55 px-4 py-3 text-[13px] leading-relaxed sm:px-5">
                    <p className="m-0 text-ink-muted">
                      <strong className="text-ink">{t('Bối cảnh:', 'Context:')}</strong> {selectedScenario.situationVi}
                    </p>
                    <p className="m-0 flex items-start gap-1.5 text-ink">
                      <UserCheck size={15} className="mt-0.5 shrink-0 text-link" aria-hidden="true" />
                      <span>
                        <strong>{t('Mục tiêu:', 'Goal:')}</strong> {selectedScenario.goalVi}
                      </span>
                    </p>
                  </div>
                )}

                {actionError && (
                  <div className="border-b border-danger/30 bg-danger/10 px-4 py-2.5 text-xs font-medium text-danger sm:px-5" role="alert">
                    {actionError}
                  </div>
                )}

                {/* Scrollable Chat Message Stream */}
                <div className="flex-1 overflow-y-auto overscroll-contain bg-surface-muted/20 px-4 py-4 sm:px-6 sm:py-5">
                  {activeSession ? (
                    <div className="mx-auto grid max-w-[48rem] gap-4">
                      {/* System pill */}
                      <div className="flex justify-center">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11.5px] font-medium text-ink-muted">
                          <MessageSquare size={12} className="text-link" aria-hidden="true" />
                          {selectedScenario.title} · {t('Vai:', 'Role:')} {selectedScenario.roleUser}
                        </span>
                      </div>

                      {activeSession.turns.map(turn => {
                        const isUser = turn.speaker === 'USER';
                        const isLatestUser = turn.id === lastUserTurnId;
                        const coachOpen = collapsedCoach[turn.id] !== undefined ? !collapsedCoach[turn.id] : isLatestUser;

                        if (!isUser) {
                          return (
                            <div key={turn.id} className="flex items-end gap-2.5">
                              <span
                                aria-hidden="true"
                                className={cx(
                                  'inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold',
                                  avatarToneByIndustry[selectedScenario.industry],
                                )}
                              >
                                {initialsFor(selectedScenario.rolePartner)}
                              </span>
                              <div className="min-w-0 max-w-[min(85%,36rem)]">
                                <div className="mb-1 flex items-baseline gap-2 px-1">
                                  <span className="text-[11.5px] font-bold text-ink">{selectedScenario.rolePartner}</span>
                                  <time dateTime={turn.createdAt} className="text-[10.5px] tabular-nums text-ink-muted">
                                    {formatTime(turn.createdAt)}
                                  </time>
                                </div>
                                <div className="rounded-[18px] rounded-bl-[4px] border border-line bg-surface px-4 py-3 text-[0.94rem] leading-relaxed text-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                                  <p lang="en" className="m-0 whitespace-pre-wrap">
                                    {turn.messageEn}
                                  </p>
                                </div>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={turn.id} className="grid justify-items-end gap-2">
                            <div className="min-w-0 max-w-[min(85%,36rem)]">
                              <div className="mb-1 flex items-baseline justify-end gap-2 px-1">
                                <time dateTime={turn.createdAt} className="text-[10.5px] tabular-nums text-ink-muted">
                                  {formatTime(turn.createdAt)}
                                </time>
                                <span className="text-[11.5px] font-bold text-ink-muted">{t('Bạn', 'You')}</span>
                              </div>
                              <div className="rounded-[18px] rounded-br-[4px] bg-action px-4 py-3 text-[0.94rem] leading-relaxed text-action-ink shadow-[0_2px_6px_color-mix(in_srgb,var(--app-action)_24%,transparent)]">
                                <p lang="en" className="m-0 whitespace-pre-wrap">
                                  {turn.messageEn}
                                </p>
                              </div>
                            </div>

                            {/* Compact Inline Coach Note */}
                            {turn.overallScore != null && (
                              <div className="w-full max-w-[min(92%,36rem)] overflow-hidden rounded-xl border border-line bg-surface text-xs shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                                <button
                                  type="button"
                                  aria-expanded={coachOpen}
                                  onClick={() => setCollapsedCoach(prev => ({ ...prev, [turn.id]: coachOpen }))}
                                  className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 border-0 bg-surface-muted/50 px-3.5 py-2 text-left font-inherit transition-colors hover:bg-surface-muted/85"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums', scoreToneClass(turn.overallScore))}>
                                      <Award size={12} aria-hidden="true" />
                                      {turn.overallScore}/100
                                    </span>
                                    <span className="text-[11.5px] tabular-nums text-ink-muted">
                                      {t('Rõ ràng', 'Clarity')} <strong className="text-ink">{turn.clarityScore ?? '—'}</strong>
                                      {' · '}
                                      {t('Giọng điệu', 'Tone')} <strong className="text-ink">{turn.toneScore ?? '—'}</strong>
                                      {' · '}
                                      {t('Từ vựng', 'Vocab')} <strong className="text-ink">{turn.vocabScore ?? '—'}</strong>
                                    </span>
                                  </div>
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-link">
                                    {coachOpen ? t('Thu gọn', 'Hide') : t('Xem góp ý', 'Coach tip')}
                                    {coachOpen ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
                                  </span>
                                </button>

                                {coachOpen && (
                                  <div className="grid gap-2.5 border-t border-line/80 px-3.5 py-3">
                                    {turn.feedbackVi && (
                                      <p className="m-0 text-[13px] leading-relaxed text-ink">{turn.feedbackVi}</p>
                                    )}
                                    {turn.betterVersionEn && (
                                      <div className="rounded-lg border border-link/20 bg-accent/20 px-3 py-2.5">
                                        <div className="mb-1 flex items-center justify-between gap-2">
                                          <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-link">
                                            <Sparkles size={12} aria-hidden="true" />
                                            {t('Cách diễn đạt Executive gợi ý', 'Executive rewrite')}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => void copyBetterVersion(turn.id, turn.betterVersionEn!)}
                                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink transition-colors hover:bg-surface-muted"
                                          >
                                            {copiedTurnId === turn.id ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                                            {copiedTurnId === turn.id ? t('Đã chép', 'Copied') : t('Chép', 'Copy')}
                                          </button>
                                        </div>
                                        <p lang="en" className="m-0 text-[13.5px] leading-relaxed text-ink">
                                          {turn.betterVersionEn}
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Live Typing Indicator */}
                      {sending && (
                        <div className="flex items-end gap-2.5" role="status" aria-live="polite">
                          <span
                            aria-hidden="true"
                            className={cx(
                              'inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold',
                              avatarToneByIndustry[selectedScenario.industry],
                            )}
                          >
                            {initialsFor(selectedScenario.rolePartner)}
                          </span>
                          <div className="inline-flex items-center gap-2 rounded-[18px] rounded-bl-[4px] border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
                            <span className="inline-flex items-center gap-1 text-link" aria-hidden="true">
                              <span className="tomwork-typing-dot" />
                              <span className="tomwork-typing-dot" />
                              <span className="tomwork-typing-dot" />
                            </span>
                            <span>{selectedScenario.rolePartner} {t('đang phản hồi…', 'is typing…')}</span>
                          </div>
                        </div>
                      )}

                      <div ref={streamEndRef} />
                    </div>
                  ) : (
                    /* Pre-Start Incoming Message Preview inside the Chat Canvas */
                    <div className="mx-auto grid max-w-[44rem] gap-5 py-2">
                      <div className="flex justify-center">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11.5px] font-medium text-ink-muted">
                          <Badge tone="accent" size="sm">{industryLabel(selectedScenario.industry, en)}</Badge>
                          <span>{selectedScenario.titleVi}</span>
                        </span>
                      </div>

                      <div className="flex items-end gap-2.5">
                        <span
                          aria-hidden="true"
                          className={cx(
                            'inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold',
                            avatarToneByIndustry[selectedScenario.industry],
                          )}
                        >
                          {initialsFor(selectedScenario.rolePartner)}
                        </span>
                        <div className="min-w-0 max-w-[min(88%,36rem)]">
                          <p className="mb-1 mt-0 px-1 text-[11.5px] font-bold text-ink">
                            {selectedScenario.rolePartner} · <span className="font-normal text-ink-muted">{t('Tin nhắn mở đầu', 'Opening message')}</span>
                          </p>
                          <div className="rounded-[18px] rounded-bl-[4px] border border-line bg-surface px-4 py-3.5 text-[0.96rem] leading-relaxed text-ink shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                            <p lang="en" className="m-0">
                              {selectedScenario.openingMessageEn}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-center gap-2 pt-2 text-center">
                        <Button
                          variant="primary"
                          disabled={starting}
                          busy={starting}
                          onClick={() => void handleStartRoleplay(selectedScenario.slug)}
                        >
                          <Play size={16} aria-hidden="true" />
                          {user
                            ? starting
                              ? t('Đang mở cuộc trò chuyện…', 'Starting chat…')
                              : t('Bắt đầu trả lời tình huống này', 'Reply & start chat')
                            : t('Đăng nhập để bắt đầu nhập vai', 'Sign in to start roleplay')}
                        </Button>
                        <span className="text-[11.5px] text-ink-muted">
                          {t('AI sẽ nhập vai đối tác và chấm điểm từng lượt trả lời của bạn.', 'AI plays your partner and coaches each reply.')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Docked Footer: Quick-Insert Phrases + Chat Composer */}
                {activeSession && (
                  activeSession.status === 'ACTIVE' ? (
                    <div className="border-t border-line bg-surface">
                      {selectedScenario.keyPhrases.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 border-b border-line/70 bg-surface-muted/35 px-4 py-2 sm:px-5">
                          <span className="mr-1 text-[11px] font-semibold text-ink-muted">
                            {t('Chèn nhanh:', 'Quick insert:')}
                          </span>
                          {selectedScenario.keyPhrases.map(phrase => (
                            <button
                              key={phrase}
                              type="button"
                              onClick={() => insertPhrase(phrase)}
                              className="cursor-pointer rounded-full border border-link/25 bg-surface px-2.5 py-0.5 text-[11.5px] font-semibold text-link transition-colors hover:border-link hover:bg-accent/40"
                            >
                              + {phrase}
                            </button>
                          ))}
                        </div>
                      )}

                      <form onSubmit={handleFormSubmit} className="px-4 py-3 sm:px-5">
                        <label htmlFor="tomwork-reply-input" className="sr-only">
                          {t('Câu trả lời tiếng Anh của bạn', 'Your English workplace response')}
                        </label>
                        <div className="overflow-hidden rounded-2xl border-[1.5px] border-edge/30 bg-surface-muted/40 transition-colors focus-within:border-action focus-within:bg-surface">
                          <textarea
                            ref={inputRef}
                            id="tomwork-reply-input"
                            rows={2}
                            maxLength={2500}
                            value={replyText}
                            onChange={e => setReplyText(e.target.value)}
                            onKeyDown={handleComposerKeyDown}
                            disabled={sending}
                            placeholder={t(
                              `Nhắn phản hồi tiếng Anh cho ${selectedScenario.rolePartner}…`,
                              `Reply in English to ${selectedScenario.rolePartner}…`,
                            )}
                            className="block max-h-36 w-full resize-none border-0 bg-transparent px-3.5 pb-1.5 pt-3 text-[0.94rem] leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1">
                            <span className="text-[11px] text-ink-muted">
                              <kbd className="rounded border border-line bg-surface px-1 py-0.5 font-mono text-[10px]">Enter</kbd>{' '}
                              {t('gửi', 'send')} ·{' '}
                              <kbd className="rounded border border-line bg-surface px-1 py-0.5 font-mono text-[10px]">Shift+Enter</kbd>{' '}
                              {t('xuống dòng', 'newline')}
                              {replyText.length > 0 && (
                                <span className="ml-2 tabular-nums opacity-75">{replyText.length}/2500</span>
                              )}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {activeSession.turnCount >= 1 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  disabled={sending || !replyText.trim()}
                                  onClick={() => void submitReply(true)}
                                >
                                  <Flag size={14} aria-hidden="true" />
                                  {t('Gửi & Kết thúc', 'Send & Finish')}
                                </Button>
                              )}
                              <Button
                                type="submit"
                                size="sm"
                                variant="primary"
                                disabled={sending || !replyText.trim()}
                                busy={sending}
                              >
                                <Send size={14} aria-hidden="true" />
                                {sending ? t('Đang gửi…', 'Sending…') : t('Gửi', 'Send')}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </form>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-[var(--app-answer-correct-bg)] px-4 py-3.5 sm:px-5">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 size={22} className="shrink-0 text-[var(--app-answer-correct-ink)]" aria-hidden="true" />
                        <div>
                          <p className="m-0 text-sm font-bold text-[var(--app-answer-correct-ink)]">
                            {t('Hoàn thành phiên nhập vai!', 'Roleplay session complete!')}
                          </p>
                          <p className="m-0 text-xs text-ink">
                            {t(
                              `Điểm trung bình: ${activeSession.avgScore}/100 sau ${activeSession.turnCount} lượt giao tiếp.`,
                              `Final average score: ${activeSession.avgScore}/100 across ${activeSession.turnCount} turns.`,
                            )}
                          </p>
                        </div>
                      </div>
                      <Button variant="primary" size="sm" onClick={() => void handleStartRoleplay(selectedScenario.slug)}>
                        <Play size={14} aria-hidden="true" />
                        {t('Luyện lại tình huống này', 'Practice again')}
                      </Button>
                    </div>
                  )
                )}
              </>
            ) : (
              <div className="grid flex-1 place-items-center p-8 text-center text-ui text-ink-muted">
                {t('Chọn một tình huống công sở bên trái để bắt đầu trò chuyện.', 'Select a workplace scenario on the left to start chatting.')}
              </div>
            )}
          </section>
        </div>
      )}
    </PageContainer>
  );
}
