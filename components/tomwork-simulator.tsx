'use client';

import { StableContent } from './ui/stable-content';

import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Flag,
  History,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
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
import { ProgressBar } from './ui/progress-bar';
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
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
          setScenariosError(cause instanceof Error ? cause.message : t('Chưa tải được danh sách tình huống.', 'Could not load workplace scenarios.'));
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
      setVersion(v => v + 1);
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
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t('Không mở được phiên hội thoại này.', 'Could not open session.'));
    } finally {
      setStarting(false);
    }
  }

  async function handleSendReply(event: FormEvent, finish = false) {
    event.preventDefault();
    if (!session || sending || session.status !== 'ACTIVE') return;
    const message = replyText.trim();
    if (!message) {
      setActionError(t('Hãy nhập câu trả lời tiếng Anh của bạn trước khi gửi.', 'Type your English workplace response first.'));
      return;
    }
    setSending(true);
    setActionError('');
    try {
      const updated = await respondWorkplaceSession(session.id, { message, finish });
      setSession(updated.session);
      setReplyText('');
      setVersion(v => v + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : t('Chưa gửi được phản hồi.', 'Could not send response.'));
    } finally {
      setSending(false);
    }
  }

  function insertPhrase(phrase: string) {
    setReplyText(prev => (prev.trim() ? `${prev.trim()} ${phrase}` : phrase));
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

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(iso));

  return (
    <PageContainer className="grid gap-6 py-2">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-caption font-semibold text-link">TomWork · Phase 4 Workplace Simulator</span>
            <Badge tone={aiAvailable ? 'success' : 'accent'} size="sm">
              <Sparkles size={13} aria-hidden="true" />
              {aiAvailable ? t('AI Roleplay đang bật', 'AI Roleplay live') : t('Chấm chuẩn Executive Heuristic', 'Executive Heuristic Coach')}
            </Badge>
          </div>
          <h1 className="mb-0 mt-1 flex items-center gap-3 text-page font-bold">
            <Briefcase size={28} className="text-link" aria-hidden="true" />
            {t('TomWork · Thực chiến tiếng Anh công sở', 'TomWork · Workplace English Roleplay')}
          </h1>
          <p className="mb-0 mt-2 max-w-prose text-ui text-ink-muted">
            {t(
              'Nhập vai xử lý tình huống thực tế (IT, Tài chính, Marketing, Logistics, Phỏng vấn, Họp đối tác) — chấm điểm Độ rõ ràng, Giọng điệu & Từ vựng chuyên ngành kèm cách diễn đạt chuẩn Executive.',
              'Roleplay real business scenarios across IT, Finance, Marketing, Logistics, Interviews, and Client Meetings with instant Clarity/Tone/Vocab scoring and executive rewrites.',
            )}
          </p>
        </div>
        <Button size="sm" onClick={() => setVersion(v => v + 1)} disabled={scenariosLoading}>
          <RefreshCw size={16} className={scenariosLoading ? 'animate-spin motion-reduce:animate-none' : undefined} aria-hidden="true" />
          {t('Làm mới', 'Refresh')}
        </Button>
      </header>

      {/* Industry Filter Pills */}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('Lọc theo ngành nghề', 'Filter by industry')}>
        {industries.map(ind => (
          <Button
            key={ind}
            size="sm"
            variant={industry === ind ? 'primary' : 'secondary'}
            pressed={industry === ind}
            onClick={() => setIndustry(ind)}
          >
            {ind === 'ALL' ? t('Tất cả tình huống', 'All scenarios') : industryLabel(ind, en)}
          </Button>
        ))}
      </div>

      {scenariosLoading && scenarios.length === 0 ? (
        <ListSkeleton kind="cards" count={2} />
      ) : scenariosError ? (
        <Card padding="lg" className="grid min-h-48 content-center justify-items-center gap-3 text-center">
          <p role="alert" className="m-0 text-danger">{scenariosError}</p>
          <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button>
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
          {/* Scenario Picker & History */}
          <aside className="grid gap-5">
            <div className="grid gap-3" aria-label={t('Chọn tình huống', 'Choose scenario')}>
              {scenarios.map(item => {
                const selected = item.slug === selectedSlug;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(item.slug);
                      if (session && session.scenario.slug !== item.slug) setSession(null);
                    }}
                    aria-current={selected ? 'true' : undefined}
                    className={cx(
                      'press-effect sketch-surface grid gap-1.5 rounded-card border-2 p-4 text-left font-inherit shadow-card transition-colors',
                      selected ? 'border-link bg-accent/45 text-ink' : 'border-edge bg-surface text-ink hover:bg-surface-muted',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge tone={selected ? 'accent' : 'neutral'} size="sm">
                        {industryLabel(item.industry, en)}
                      </Badge>
                      <Badge tone="outline" size="sm">{item.difficulty}</Badge>
                    </div>
                    <strong className="text-ui font-bold leading-snug">{item.title}</strong>
                    <span className="text-caption text-ink-muted">{item.titleVi}</span>
                    <span className="text-caption text-ink-muted">
                      {item.roleUser} ↔ {item.rolePartner}
                    </span>
                  </button>
                );
              })}
            </div>

            {user && sessionsHistory.length > 0 && (
              <section aria-labelledby="tomwork-history-heading" className="grid gap-2.5">
                <h2 id="tomwork-history-heading" className="m-0 flex items-center gap-1.5 text-caption font-bold uppercase tracking-wide text-ink-muted">
                  <History size={15} aria-hidden="true" />
                  {t('Phiên hội thoại gần đây', 'Recent sessions')}
                </h2>
                <div className="overflow-hidden rounded-card border-2 border-edge bg-surface shadow-card">
                  {sessionsHistory.slice(0, 8).map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleResumeSession(item.id)}
                      className={cx(
                        'flex w-full items-center justify-between gap-2 border-0 border-b border-line bg-transparent px-3.5 py-3 text-left font-inherit text-ink last:border-0 hover:bg-accent/25',
                        session?.id === item.id && 'bg-accent/40',
                      )}
                    >
                      <div className="min-w-0">
                        <p className="m-0 truncate text-caption font-bold">{item.scenarioTitle}</p>
                        <p className="m-0 text-caption text-ink-muted">
                          {item.turnCount}/{item.maxTurns} · {formatDate(item.updatedAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge tone={item.status === 'COMPLETED' ? 'success' : 'accent'} size="sm">
                          {item.avgScore > 0 ? `${item.avgScore}` : item.status === 'ACTIVE' ? t('Mở', 'Live') : '—'}
                        </Badge>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </aside>

          {/* Roleplay Briefing + Chat Simulator */}
          <StableContent contentClassName="grid min-w-0 gap-5">
            {selectedScenario ? (
              <>
                <Card padding="lg" className="grid gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent" size="md">{industryLabel(selectedScenario.industry, en)}</Badge>
                        <Badge tone="outline" size="md">CEFR {selectedScenario.difficulty}</Badge>
                      </div>
                      <h2 className="mb-0 mt-2 text-section font-bold">{selectedScenario.title}</h2>
                      <p className="mb-0 mt-0.5 text-ui text-ink-muted">{selectedScenario.titleVi}</p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={starting}
                      busy={starting}
                      onClick={() => void handleStartRoleplay(selectedScenario.slug)}
                    >
                      <Play size={16} aria-hidden="true" />
                      {starting
                        ? t('Đang mở phiên…', 'Starting…')
                        : session && session.scenario.slug === selectedScenario.slug
                          ? t('Tình huống mới', 'Restart')
                          : t('Bắt đầu nhập vai', 'Start Roleplay')}
                    </Button>
                  </div>

                  <div className="grid gap-2.5 rounded-control border border-line bg-surface-muted/50 p-4 text-ui">
                    <p className="m-0">
                      <strong>{t('Vai của bạn:', 'Your role:')}</strong> {selectedScenario.roleUser} {' · '}
                      <strong>{t('Đối tác:', 'Partner:')}</strong> {selectedScenario.rolePartner}
                    </p>
                    <p className="m-0 text-ink-muted">
                      <strong className="text-ink">{t('Bối cảnh:', 'Situation:')}</strong> {selectedScenario.situationVi}
                    </p>
                    <p className="m-0 flex items-start gap-1.5 text-ink">
                      <UserCheck size={17} className="mt-0.5 shrink-0 text-link" aria-hidden="true" />
                      <span>
                        <strong>{t('Mục tiêu giao tiếp:', 'Goal:')}</strong> {selectedScenario.goalVi}
                      </span>
                    </p>
                  </div>

                  {selectedScenario.keyPhrases.length > 0 && (
                    <div className="grid gap-1.5">
                      <span className="text-caption font-semibold text-ink-muted">
                        {t('Cụm từ Executive gợi ý (bấm để chèn vào câu trả lời):', 'Executive key phrases (click to insert):')}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {selectedScenario.keyPhrases.map(phrase => (
                          <button
                            key={phrase}
                            type="button"
                            onClick={() => insertPhrase(phrase)}
                            className="rounded-control border border-line bg-surface px-2.5 py-1 text-caption font-semibold text-link hover:bg-accent/35"
                          >
                            + {phrase}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>

                {actionError && (
                  <p role="alert" className="m-0 rounded-control border border-danger bg-danger/10 px-4 py-3 text-ui text-danger">
                    {actionError}
                  </p>
                )}

                {session && session.scenario.slug === selectedScenario.slug ? (
                  <Card as="section" padding="lg" className="grid gap-5">
                    {/* Live Score Meter */}
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <MessageSquare size={20} className="text-link" aria-hidden="true" />
                        <h3 className="m-0 text-learning font-bold">
                          {t('Hội thoại mô phỏng', 'Live Roleplay Chat')}
                        </h3>
                        <Badge tone={session.status === 'COMPLETED' ? 'success' : 'accent'} size="sm">
                          {session.status === 'COMPLETED'
                            ? t('Hoàn thành', 'Completed')
                            : t(`Lượt ${session.turnCount}/${session.maxTurns}`, `Turn ${session.turnCount}/${session.maxTurns}`)}
                        </Badge>
                      </div>
                      <div className="flex min-w-[13rem] items-center gap-3">
                        <div className="flex-1">
                          <div className="mb-1 flex justify-between text-caption">
                            <span className="text-ink-muted">{t('Điểm trung bình', 'Avg score')}</span>
                            <strong className="text-link tabular-nums">{session.avgScore}/100</strong>
                          </div>
                          <ProgressBar value={session.avgScore} max={100} aria-label="Session average score" />
                        </div>
                      </div>
                    </div>

                    {/* Conversation Turns */}
                    <div className="grid gap-4">
                      {session.turns.map(turn => {
                        const isUser = turn.speaker === 'USER';
                        return (
                          <div key={turn.id} className={cx('grid gap-2', isUser ? 'justify-items-end' : 'justify-items-start')}>
                            <div
                              className={cx(
                                'max-w-[42rem] rounded-card border-2 px-4 py-3 shadow-card',
                                isUser
                                  ? 'border-link bg-accent/40 text-ink'
                                  : 'border-edge bg-surface-muted/70 text-ink',
                              )}
                            >
                              <p className="mb-1 mt-0 text-caption font-bold text-link">
                                {isUser ? `${t('Bạn', 'You')} (${session.scenario.roleUser})` : session.scenario.rolePartner}
                              </p>
                              <p lang="en" className="m-0 whitespace-pre-wrap font-reading text-ui leading-relaxed">
                                {turn.messageEn}
                              </p>
                            </div>

                            {isUser && turn.overallScore != null && (
                              <div className="grid w-full max-w-[42rem] gap-2.5 rounded-control border border-line bg-surface p-3.5 text-caption">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 font-bold text-link">
                                    <Award size={15} aria-hidden="true" />
                                    {t('Đánh giá lượt nói:', 'Turn score:')} {turn.overallScore}/100
                                  </span>
                                  <div className="flex flex-wrap items-center gap-2 text-ink-muted tabular-nums">
                                    <span>{t('Rõ ràng', 'Clarity')}: <strong>{turn.clarityScore ?? '—'}</strong></span>
                                    <span>·</span>
                                    <span>{t('Giọng điệu', 'Tone')}: <strong>{turn.toneScore ?? '—'}</strong></span>
                                    <span>·</span>
                                    <span>{t('Từ vựng', 'Vocab')}: <strong>{turn.vocabScore ?? '—'}</strong></span>
                                  </div>
                                </div>
                                {turn.feedbackVi && <p className="m-0 text-ui text-ink">{turn.feedbackVi}</p>}
                                {turn.betterVersionEn && (
                                  <div className="rounded-control border border-line bg-accent/20 p-2.5">
                                    <div className="mb-1 flex items-center justify-between gap-2">
                                      <span className="inline-flex items-center gap-1 font-bold text-link">
                                        <Sparkles size={13} aria-hidden="true" />
                                        {t('Cách diễn đạt Executive gợi ý', 'Executive rewrite')}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => void copyBetterVersion(turn.id, turn.betterVersionEn!)}
                                        className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2 py-0.5 text-caption font-semibold text-ink hover:bg-surface-muted"
                                      >
                                        {copiedTurnId === turn.id ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                                        {copiedTurnId === turn.id ? t('Đã chép', 'Copied') : t('Chép', 'Copy')}
                                      </button>
                                    </div>
                                    <p lang="en" className="m-0 font-reading text-ui text-ink">
                                      {turn.betterVersionEn}
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Composer or Completed Banner */}
                    {session.status === 'ACTIVE' ? (
                      <form onSubmit={e => void handleSendReply(e, false)} className="grid gap-3 border-t border-line pt-4">
                        <label htmlFor="tomwork-reply-input" className="font-semibold text-ink">
                          {t('Câu trả lời tiếng Anh của bạn', 'Your English workplace response')}
                        </label>
                        <textarea
                          id="tomwork-reply-input"
                          rows={3}
                          maxLength={2500}
                          value={replyText}
                          onChange={e => setReplyText(e.target.value)}
                          placeholder={t(
                            'Viết phản hồi chuyên nghiệp bằng tiếng Anh (có thể bấm cụm từ gợi ý ở trên để chèn nhanh)…',
                            'Write a clear, professional English reply (click key phrases above to insert)…',
                          )}
                          className="w-full resize-y rounded-control border-2 border-edge bg-surface p-3 font-reading text-ui text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-link"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button type="submit" variant="primary" disabled={sending || !replyText.trim()} busy={sending}>
                              <Send size={16} aria-hidden="true" />
                              {sending ? t('Đối tác đang phản hồi…', 'Sending…') : t('Gửi phản hồi', 'Send reply')}
                            </Button>
                            {session.turnCount >= 1 && (
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={sending || !replyText.trim()}
                                onClick={e => void handleSendReply(e, true)}
                              >
                                <Flag size={16} aria-hidden="true" />
                                {t('Gửi & Kết thúc', 'Send & Finish')}
                              </Button>
                            )}
                          </div>
                          <span className="text-caption text-ink-muted tabular-nums">
                            {replyText.length}/2500
                          </span>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border-2 border-success bg-success/10 p-4">
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 size={24} className="shrink-0 text-success" aria-hidden="true" />
                          <div>
                            <p className="m-0 font-bold text-success">
                              {t('Hoàn thành phiên nhập vai!', 'Roleplay session complete!')}
                            </p>
                            <p className="m-0 text-caption text-ink">
                              {t(`Điểm trung bình: ${session.avgScore}/100 sau ${session.turnCount} lượt giao tiếp.`, `Final average score: ${session.avgScore}/100 across ${session.turnCount} turns.`)}
                            </p>
                          </div>
                        </div>
                        <Button variant="primary" size="sm" onClick={() => void handleStartRoleplay(selectedScenario.slug)}>
                          <Play size={15} aria-hidden="true" />
                          {t('Luyện lại tình huống này', 'Practice again')}
                        </Button>
                      </div>
                    )}
                  </Card>
                ) : (
                  <Card tone="tint" padding="lg" className="grid gap-3">
                    <p className="m-0 text-caption font-semibold text-link">
                      {t('Tin nhắn mở đầu từ đối tác:', 'Opening message preview:')}
                    </p>
                    <blockquote lang="en" className="m-0 border-l-4 border-link pl-4 font-reading text-learning text-ink">
                      “{selectedScenario.openingMessageEn}”
                    </blockquote>
                    <div className="pt-1">
                      <Button
                        variant="primary"
                        disabled={starting}
                        busy={starting}
                        onClick={() => void handleStartRoleplay(selectedScenario.slug)}
                      >
                        <Play size={17} aria-hidden="true" />
                        {user
                          ? starting
                            ? t('Đang khởi tạo…', 'Starting…')
                            : t('Bắt đầu hội thoại ngay', 'Start roleplay now')
                          : t('Đăng nhập để bắt đầu nhập vai', 'Sign in to start roleplay')}
                      </Button>
                    </div>
                  </Card>
                )}
              </>
            ) : (
              <Card padding="lg">
                <p className="m-0 text-ui text-ink-muted">
                  {t('Chọn một tình huống công sở bên trái để bắt đầu.', 'Select a workplace scenario to begin.')}
                </p>
              </Card>
            )}
          </StableContent>
        </div>
      )}
    </PageContainer>
  );
}
