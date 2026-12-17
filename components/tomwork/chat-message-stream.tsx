'use client';

import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquare,
  Play,
  Sparkles,
} from 'lucide-react';
import type { RefObject } from 'react';
import { industryLabel, type ScenarioView, type SessionDetail } from '../../lib/workplace-api';
import { cx } from '../../lib/ui-variants';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  avatarToneByIndustry,
  formatTurnTime,
  initialsFor,
  scoreToneClass,
} from './tomwork-shared';

type Props = {
  scenario: ScenarioView;
  activeSession: SessionDetail | null;
  lastUserTurnId?: string;
  collapsedCoach: Record<string, boolean>;
  copiedTurnId: string | null;
  sending: boolean;
  starting: boolean;
  signedIn: boolean;
  en: boolean;
  streamRef: RefObject<HTMLDivElement | null>;
  onToggleCoach: (turnId: string, currentlyOpen: boolean) => void;
  onCopyBetterVersion: (turnId: string, text: string) => void;
  onStartRoleplay: (slug: string) => void;
};

export function ChatMessageStream({
  scenario,
  activeSession,
  lastUserTurnId,
  collapsedCoach,
  copiedTurnId,
  sending,
  starting,
  signedIn,
  en,
  streamRef,
  onToggleCoach,
  onCopyBetterVersion,
  onStartRoleplay,
}: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);

  return (
    <div
      ref={streamRef}
      className="notebook-scroll flex-1 overflow-y-auto bg-surface-muted/20 px-4 py-4 sm:px-6 sm:py-5"
    >
      {activeSession ? (
        <div className="mx-auto grid max-w-[48rem] gap-4">
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11.5px] font-medium text-ink-muted">
              <MessageSquare size={12} className="text-link" aria-hidden="true" />
              {scenario.title} · {t('Vai:', 'Role:')} {scenario.roleUser}
            </span>
          </div>

          {activeSession.turns.map(turn => {
            const isUser = turn.speaker === 'USER';
            const isLatestUser = turn.id === lastUserTurnId;
            const coachOpen =
              collapsedCoach[turn.id] !== undefined ? !collapsedCoach[turn.id] : isLatestUser;

            if (!isUser) {
              return (
                <div key={turn.id} className="flex items-end gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cx(
                      'inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold',
                      avatarToneByIndustry[scenario.industry]
                    )}
                  >
                    {initialsFor(scenario.rolePartner)}
                  </span>
                  <div className="min-w-0 max-w-[min(85%,36rem)]">
                    <div className="mb-1 flex items-baseline gap-2 px-1">
                      <span className="text-[11.5px] font-bold text-ink">
                        {scenario.rolePartner}
                      </span>
                      <time
                        dateTime={turn.createdAt}
                        className="text-[10.5px] tabular-nums text-ink-muted"
                      >
                        {formatTurnTime(turn.createdAt, en)}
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
                    <time
                      dateTime={turn.createdAt}
                      className="text-[10.5px] tabular-nums text-ink-muted"
                    >
                      {formatTurnTime(turn.createdAt, en)}
                    </time>
                    <span className="text-[11.5px] font-bold text-ink-muted">
                      {t('Bạn', 'You')}
                    </span>
                  </div>
                  <div className="rounded-[18px] rounded-br-[4px] bg-action px-4 py-3 text-[0.94rem] leading-relaxed text-action-ink shadow-[0_2px_6px_color-mix(in_srgb,var(--app-action)_24%,transparent)]">
                    <p lang="en" className="m-0 whitespace-pre-wrap">
                      {turn.messageEn}
                    </p>
                  </div>
                </div>

                {turn.overallScore != null && (
                  <div className="w-full max-w-[min(92%,36rem)] overflow-hidden rounded-xl border border-line bg-surface text-xs shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                    <button
                      type="button"
                      aria-expanded={coachOpen}
                      onClick={() => onToggleCoach(turn.id, coachOpen)}
                      className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 border-0 bg-surface-muted/50 px-3.5 py-2 text-left font-inherit transition-colors hover:bg-surface-muted/85"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cx(
                            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums',
                            scoreToneClass(turn.overallScore)
                          )}
                        >
                          <Award size={12} aria-hidden="true" />
                          {turn.overallScore}/100
                        </span>
                        <span className="text-[11.5px] tabular-nums text-ink-muted">
                          {t('Rõ ràng', 'Clarity')}{' '}
                          <strong className="text-ink">{turn.clarityScore ?? '—'}</strong>
                          {' · '}
                          {t('Giọng điệu', 'Tone')}{' '}
                          <strong className="text-ink">{turn.toneScore ?? '—'}</strong>
                          {' · '}
                          {t('Từ vựng', 'Vocab')}{' '}
                          <strong className="text-ink">{turn.vocabScore ?? '—'}</strong>
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-link">
                        {coachOpen ? t('Thu gọn', 'Hide') : t('Xem góp ý', 'Coach tip')}
                        {coachOpen ? (
                          <ChevronUp size={13} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={13} aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {coachOpen && (
                      <div className="grid gap-2.5 border-t border-line/80 px-3.5 py-3">
                        {turn.feedbackVi && (
                          <p className="m-0 text-[13px] leading-relaxed text-ink">
                            {turn.feedbackVi}
                          </p>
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
                                onClick={() => onCopyBetterVersion(turn.id, turn.betterVersionEn!)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink transition-colors hover:bg-surface-muted"
                              >
                                {copiedTurnId === turn.id ? (
                                  <Check size={11} aria-hidden="true" />
                                ) : (
                                  <Copy size={11} aria-hidden="true" />
                                )}
                                {copiedTurnId === turn.id
                                  ? t('Đã chép', 'Copied')
                                  : t('Chép', 'Copy')}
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

          {sending && (
            <div className="flex items-end gap-2.5" role="status" aria-live="polite">
              <span
                aria-hidden="true"
                className={cx(
                  'inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold',
                  avatarToneByIndustry[scenario.industry]
                )}
              >
                {initialsFor(scenario.rolePartner)}
              </span>
              <div className="inline-flex items-center gap-2 rounded-[18px] rounded-bl-[4px] border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1 text-link" aria-hidden="true">
                  <span className="tomwork-typing-dot" />
                  <span className="tomwork-typing-dot" />
                  <span className="tomwork-typing-dot" />
                </span>
                <span>
                  {scenario.rolePartner} {t('đang phản hồi…', 'is typing…')}
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="mx-auto grid max-w-[44rem] gap-5 py-2">
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11.5px] font-medium text-ink-muted">
              <Badge tone="accent" size="sm">
                {industryLabel(scenario.industry, en)}
              </Badge>
              <span>{scenario.titleVi}</span>
            </span>
          </div>

          <div className="flex items-end gap-2.5">
            <span
              aria-hidden="true"
              className={cx(
                'inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold',
                avatarToneByIndustry[scenario.industry]
              )}
            >
              {initialsFor(scenario.rolePartner)}
            </span>
            <div className="min-w-0 max-w-[min(88%,36rem)]">
              <p className="mb-1 mt-0 px-1 text-[11.5px] font-bold text-ink">
                {scenario.rolePartner} ·{' '}
                <span className="font-normal text-ink-muted">
                  {t('Tin nhắn mở đầu', 'Opening message')}
                </span>
              </p>
              <div className="rounded-[18px] rounded-bl-[4px] border border-line bg-surface px-4 py-3.5 text-[0.96rem] leading-relaxed text-ink shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
                <p lang="en" className="m-0">
                  {scenario.openingMessageEn}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 pt-2 text-center">
            <Button
              variant="primary"
              disabled={starting}
              busy={starting}
              onClick={() => onStartRoleplay(scenario.slug)}
            >
              <Play size={16} aria-hidden="true" />
              {signedIn
                ? starting
                  ? t('Đang mở cuộc trò chuyện…', 'Starting chat…')
                  : t('Bắt đầu trả lời tình huống này', 'Reply & start chat')
                : t('Đăng nhập để bắt đầu nhập vai', 'Sign in to start roleplay')}
            </Button>
            <span className="text-[11.5px] text-ink-muted">
              {t(
                'AI sẽ nhập vai đối tác và chấm điểm từng lượt trả lời của bạn.',
                'AI plays your partner and coaches each reply.'
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
