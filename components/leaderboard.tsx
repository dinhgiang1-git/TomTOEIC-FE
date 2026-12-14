'use client';

import { StableContent } from './ui/stable-content';

import Link from 'next/link';
import { ArrowRight, ChevronDown, Flame, HelpCircle, RefreshCw, Sparkles, Swords, Target, Users, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { loadLeaderboard, type LeaderboardEntry, type LeaderboardData, type LeaderboardMetric } from '../lib/leaderboard-api';
import { buttonBaseClass, buttonSizes, buttonVariants, cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { LeaderboardSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { PageContainer } from './ui/page-container';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';
import { TomLeaderboardIcon } from './ui/tom-icons';
import { usePageTitle } from './ui-text';

const avatarPalettes = [
  'bg-[#dce9ff] text-[#1d4278] dark:bg-[#2a3b58] dark:text-[#d9e8ff]',
  'bg-[#d7f1e6] text-[#17523c] dark:bg-[#223d34] dark:text-[#cbf2df]',
  'bg-[#fce8bf] text-[#6d480a] dark:bg-[#44351d] dark:text-[#fde6a8]',
  'bg-[#ebdffb] text-[#4c2e78] dark:bg-[#382b4c] dark:text-[#e7d9ff]',
  'bg-[#fbdde6] text-[#7a2944] dark:bg-[#492935] dark:text-[#ffd7e4]',
  'bg-[#fde2d2] text-[#7c3714] dark:bg-[#472d22] dark:text-[#ffdfd0]',
];

function avatarPalette(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return avatarPalettes[hash % avatarPalettes.length];
}

function PodiumCrown({ rank }: { rank: 1 | 2 | 3 }) {
  if (rank === 3) {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" className="lb-avatar-crown" aria-hidden="true">
        <path
          d="m12 3 2.5 5.1 5.6.8-4.1 4 1 5.6L12 15.8 7 18.5l1-5.6-4.1-4 5.6-.8L12 3Z"
          fill="#eb9d63"
          stroke="#5c3012"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  const fill = rank === 1 ? '#f7c942' : '#c6d6ee';
  const stroke = rank === 1 ? '#6e4c0b' : '#324869';
  const gem = rank === 1 ? '#ef5d7a' : '#5194ff';
  return (
    <svg width="28" height="24" viewBox="0 0 28 24" className="lb-avatar-crown" aria-hidden="true">
      <path
        d="M3.5 19 2 7.5 8.5 12 14 4l5.5 8L26 7.5 24.5 19H3.5Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14" r="1.8" fill={gem} />
    </svg>
  );
}

export function Leaderboard() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const signIn = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const title = t('Bảng xếp hạng', 'Leaderboard');
  usePageTitle(title);
  const [metric, setMetric] = useState<LeaderboardMetric>('score');
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ key: string; data?: LeaderboardData; error?: boolean }>({ key: '' });
  const requestId = useRef(0);
  const key = String(user?.id ?? 'guest') + ':' + metric;
  const current = state.key === key ? state : undefined;
  const busy = !current?.data && !current?.error;
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const id = ++requestId.current;
    setRefreshing(true);
    loadLeaderboard(metric, Boolean(user), controller.signal)
      .then(data => {
        if (!controller.signal.aborted && id === requestId.current) setState({ key, data });
      })
      .catch(() => {
        if (!controller.signal.aborted && id === requestId.current) setState({ key, error: true });
      })
      .finally(() => {
        if (!controller.signal.aborted && id === requestId.current) setRefreshing(false);
      });
    return () => controller.abort();
  }, [ready, key, metric, user?.id, version]);

  const data = current?.data;
  const number = (value: number) => new Intl.NumberFormat(en ? 'en-GB' : 'vi-VN').format(value);
  const unit = metric === 'score' ? t('điểm', 'points') : t('ngày', 'days');
  const value = (entry: LeaderboardEntry) => (metric === 'score' ? entry.totalScore : entry.currentStreak);
  const Icon = metric === 'score' ? Zap : Flame;
  const selfId = user?.id;

  function streakLabel(streak: number) {
    if (streak >= 14) return t('Chuỗi lửa 14+', '14+ day fire');
    if (streak >= 7) return t('Bền bỉ 7+', '7+ day streak');
    return null;
  }

  function avatar(entry: LeaderboardEntry, size: 'sm' | 'md' | 'lg' = 'sm', rank?: 1 | 2 | 3) {
    const dim = size === 'lg' ? 'h-[4.5rem] w-[4.5rem] text-page' : size === 'md' ? 'h-16 w-16 text-section' : 'h-11 w-11 text-ui';
    return (
      <span className="relative inline-flex shrink-0">
        {rank && <PodiumCrown rank={rank} />}
        <span
          className={cx(
            'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-edge font-bold dark:border-edge/85',
            dim,
            avatarPalette(entry.userId || entry.displayName),
            rank && 'lb-avatar-ring',
          )}
        >
          {entry.displayName.trim().slice(0, 1).toUpperCase() || '?'}
          {entry.avatarUrl && (
            <img
              src={entry.avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover"
              onError={event => {
                event.currentTarget.hidden = true;
              }}
            />
          )}
        </span>
      </span>
    );
  }

  const leaderValue = data?.entries[0] ? Math.max(1, value(data.entries[0])) : 1;

  function row(entry: LeaderboardEntry, self = false, staggerIndex = 0, showRaceBar = true) {
    const isMe = self || (Boolean(selfId) && entry.userId === selfId);
    const badge = streakLabel(entry.currentStreak);
    const hasStreak = entry.currentStreak > 0;
    const entryVal = value(entry);
    const ratio = data?.entries.length ? Math.max(entryVal > 0 ? 6 : 0, Math.min(100, Math.round((entryVal / leaderValue) * 100))) : 0;
    const isTop1 = entry.rank === 1;
    const isTop2 = entry.rank === 2;
    const isTop3 = entry.rank === 3;
    return (
      <div
        key={entry.userId}
        style={{ animationDelay: `${Math.min(staggerIndex, 8) * 35}ms` }}
        className={cx(
          'lb-row flex min-w-0 items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5',
          isMe && 'bg-accent/40',
        )}
      >
        <span
          className={cx(
            'grid h-8 min-w-[2.75rem] shrink-0 place-items-center rounded-control border px-1.5 text-sm font-bold tabular-nums',
            isTop1
              ? 'border-[#8b6a1f] bg-[#f4ca44] text-[#2c2108]'
              : isTop2
                ? 'border-[#4e6a94] bg-[#dbe7fb] text-[#1f3557] dark:border-[#8fb0de] dark:bg-[#3b4b63] dark:text-[#eef5ff]'
                : isTop3
                  ? 'border-[#9a5e34] bg-[#f8cfa9] text-[#4e2a10] dark:border-[#df9d6e] dark:bg-[#5a3c2d] dark:text-[#fff0e2]'
                  : isMe
                    ? 'border-link/45 bg-action/15 text-link'
                    : 'border-edge/20 bg-surface-muted/75 text-ink',
          )}
        >
          {entry.rank == null ? '—' : '#' + number(entry.rank)}
        </span>
        {avatar(entry, 'sm')}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="m-0 break-words font-bold text-ink">{entry.displayName}</p>
            {isMe && (
              <span className="inline-flex items-center rounded-full bg-action px-2 py-0.5 text-[0.7rem] font-bold leading-none text-action-ink">
                {t('Bạn', 'You')}
              </span>
            )}
            {badge && (
              <span className="inline-flex items-center gap-1 rounded-full border border-warning/60 bg-warning/20 px-2 py-0.5 text-[0.7rem] font-bold leading-none text-[var(--warning-text)]">
                <Flame size={11} aria-hidden="true" />
                {badge}
              </span>
            )}
          </div>
          <p className="m-0 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-caption text-ink-muted">
            <span className={cx('inline-flex items-center gap-1 tabular-nums', hasStreak && 'font-semibold text-[#c95d16] dark:text-[#ffb454]')}>
              <Flame size={13} aria-hidden="true" />
              {number(entry.currentStreak)} {t('ngày', 'd')}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Zap size={13} className="text-link" aria-hidden="true" />
              {number(entry.totalScore)} {t('điểm', 'pts')}
            </span>
          </p>
          {showRaceBar && entryVal > 0 && (
            <div className="lb-race-track mt-2 max-w-md" aria-hidden="true">
              <span
                className="lb-race-fill"
                data-tier={isTop1 ? 'leader' : metric === 'streak' ? 'streak' : undefined}
                style={{ width: `${ratio}%` }}
              />
            </div>
          )}
        </div>
        <span
          className={cx(
            'lb-score-pill inline-flex shrink-0 items-center gap-1.5 rounded-control border-2 px-3 py-1.5 text-sm font-bold tabular-nums shadow-[1.5px_2px_0_color-mix(in_srgb,var(--app-edge)_25%,transparent)]',
            metric === 'score'
              ? 'border-edge/35 bg-accent/55 text-accent-ink'
              : 'border-warning/60 bg-warning/20 text-ink',
          )}
        >
          <Icon size={15} className={metric === 'score' ? 'text-link' : 'text-[#d16317] dark:text-[#ffb454]'} aria-hidden="true" />
          {number(entryVal)}
          <span className="sr-only"> {unit}</span>
        </span>
      </div>
    );
  }

  const podium = data?.entries.slice(0, 3) ?? [];
  const tenthEntry = data?.entries[9];
  const openSlots = data ? Math.max(0, 10 - data.entries.length) : 0;
  const listEntries = data?.entries ?? [];

  const rivalryBanner = (() => {
    if (!data?.entries.length) return null;
    const first = data.entries[0];
    const second = data.entries[1];
    if (data.self && data.self.rank != null && data.self.rank > 1 && data.self.rank <= 10) {
      const target = data.entries[data.self.rank - 2];
      if (target) {
        const diff = Math.max(1, value(target) - value(data.self) + (value(target) === value(data.self) ? 1 : 0));
        return {
          icon: Target,
          title: t(`Mục tiêu kế tiếp: vượt ${target.displayName} lên hạng #${data.self.rank - 1}`, `Next target: pass ${target.displayName} for #${data.self.rank - 1}`),
          detail: t(`Chỉ còn cách ${number(diff)} ${unit} — làm thêm vài câu để bứt phá ngay!`, `Only ${number(diff)} ${unit} away — complete a few more answers to climb!`),
          percent: Math.min(96, Math.max(8, Math.round((value(data.self) / Math.max(1, value(target))) * 100))),
        };
      }
    }
    if (first && second) {
      const lead = Math.max(0, value(first) - value(second));
      const userLeads = Boolean(selfId) && first.userId === selfId;
      const closeRace = lead <= 5;
      return {
        icon: Swords,
        title: userLeads
          ? closeRace
            ? t(`Báo động! ${second.displayName} chỉ còn cách bạn ${number(lead)} ${unit}!`, `Close chase! ${second.displayName} is only ${number(lead)} ${unit} behind you!`)
            : t(`Bạn đang dẫn đầu bảng trước ${second.displayName} (+${number(lead)} ${unit})`, `You lead ${second.displayName} by +${number(lead)} ${unit}`)
          : t(`Cuộc đua ngôi đầu: ${first.displayName} dẫn trước ${second.displayName} +${number(lead)} ${unit}`, `Top race: ${first.displayName} leads ${second.displayName} by +${number(lead)} ${unit}`),
        detail: userLeads
          ? first.currentStreak === 0
            ? t('Làm 1 câu đúng hôm nay để kích hoạt chuỗi ngày học và bảo vệ ngôi đầu!', 'Answer 1 question right today to ignite your streak and defend #1!')
            : t('Giữ nhịp học mỗi ngày để bảo vệ vững chắc ngôi Quán quân!', 'Keep your daily pace to lock in the #1 spot!')
          : t('Mỗi câu trả lời đúng đều cộng điểm trực tiếp — cuộc đua đang rất sôi động!', 'Every verified answer counts directly toward the rankings!'),
        percent: Math.min(100, Math.max(10, Math.round((value(second) / Math.max(1, value(first))) * 100))),
      };
    }
    return null;
  })();

  const selfMotivation = (() => {
    if (!data?.self) return null;
    if (data.self.currentStreak === 0) {
      return t('Làm 1 câu chấm đúng hôm nay để bật chuỗi lửa 1 ngày đầu tiên!', 'Get 1 verified answer right today to ignite your first day streak!');
    }
    if (data.self.rank != null && data.self.rank <= 3) {
      return t('Bạn đang đứng trên bục Top 3 — giữ vững phong độ mỗi ngày nhé!', 'You are on the Top 3 podium — keep up the momentum!');
    }
    if (data.self.rank != null && data.self.rank <= 10) {
      const above = data.entries[data.self.rank - 2];
      const gap = above ? Math.max(1, value(above) - value(data.self)) : 0;
      if (gap > 0) {
        return t(
          `Bạn đang trong Top 10 — thêm ${number(gap)} ${unit} nữa để vượt lên hạng #${data.self.rank - 1}!`,
          `You are in the Top 10 — ${number(gap)} more ${unit} to reach #${data.self.rank - 1}!`,
        );
      }
      return t('Bạn đang trong Top 10 học viên chăm chỉ nhất!', 'You are in the Top 10 most dedicated learners!');
    }
    if (tenthEntry) {
      const gap = Math.max(1, value(tenthEntry) - value(data.self) + 1);
      return t(
        `Thêm ${number(gap)} ${unit} nữa để chạm mốc Top 10!`,
        `${number(gap)} more ${unit} to break into the Top 10!`,
      );
    }
    return null;
  })();

  function podiumDelta(index: number) {
    if (!podium.length) return null;
    const entry = podium[index];
    if (index === 0) {
      const second = podium[1];
      if (!second) return t('Đang dẫn đầu', 'Leading');
      const lead = value(entry) - value(second);
      return lead > 0
        ? t(`Dẫn trước +${number(lead)} ${unit}`, `Ahead by +${number(lead)} ${unit}`)
        : t('Đang giữ ngôi đầu', 'Holding #1');
    }
    const prev = podium[index - 1];
    const gap = Math.max(0, value(prev) - value(entry));
    return gap > 0
      ? t(`Cách #${index} · ${number(gap)} ${unit}`, `${number(gap)} ${unit} behind #${index}`)
      : t(`Bám sát #${index}`, `Neck and neck with #${index}`);
  }

  return (
    <PageContainer className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="m-0 flex items-center gap-3 text-page font-bold">
            <TomLeaderboardIcon size={30} aria-hidden="true" />
            <span className="lb-title-mark">{title}</span>
          </h1>
          <p className="mb-0 mt-2 text-ink-muted">
            {t('Top 10 học viên chăm chỉ nhất — mỗi câu chấm đúng là một bước tiến mới.', 'Top 10 dedicated learners — every verified answer counts.')}
          </p>
        </div>
        <Button size="sm" onClick={() => setVersion(v => v + 1)} disabled={refreshing || !ready}>
          <RefreshCw size={17} className={refreshing ? 'animate-spin motion-reduce:animate-none' : undefined} aria-hidden="true" />
          {t('Làm mới', 'Refresh')}
        </Button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl size="sm" layout="auto" count={2} activeIndex={metric === 'score' ? 0 : 1} role="group" aria-label={t('Xếp hạng theo', 'Rank by')} className="w-full sm:w-auto">
          {(['score', 'streak'] as const).map((item, index) => {
            const TabIcon = index === 0 ? Zap : Flame;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={metric === item}
                onClick={() => setMetric(item)}
                className={cx(segmentButtonClass, metric === item && 'text-action-ink')}
              >
                <TabIcon size={18} aria-hidden="true" />
                {index === 0 ? t('Tổng điểm', 'Total points') : t('Chuỗi ngày học', 'Learning streak')}
              </button>
            );
          })}
        </SegmentedControl>
        {data && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-edge/20 bg-surface px-3 py-1 text-xs font-semibold tabular-nums text-ink-muted">
            <Users size={14} className="text-link" aria-hidden="true" />
            {number(data.participantCount)} {t('học viên có điểm', 'learners with points')}
          </span>
        )}
      </div>

      <StableContent key={user?.id ?? 'guest'} pending={busy}>
        <section aria-label={t('Top 10 học viên', 'Top 10 learners')} aria-busy={busy || refreshing}>
          {busy ? (
            <LeaderboardSkeleton label={t('Đang tải bảng xếp hạng…', 'Loading leaderboard…')} />
          ) : current?.error ? (
            <div role="alert" className="grid min-h-[20rem] content-center justify-items-center gap-4 rounded-card border border-line bg-surface">
              <p className="m-0">{t('Chưa tải được bảng xếp hạng. Bạn thử lại nhé.', 'Could not load the leaderboard. Please try again.')}</p>
              <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button>
            </div>
          ) : !data?.entries.length ? (
            <div className="grid min-h-[20rem] content-center justify-items-center gap-2 rounded-card border-2 border-edge bg-surface px-5 text-center shadow-card">
              <TomLeaderboardIcon size={40} className="mb-1" aria-hidden="true" />
              <h2 className="m-0 text-section font-bold">{t('Bảng xếp hạng đang chờ người mở đầu', 'Be the first on the leaderboard')}</h2>
              <p className="m-0 max-w-prose text-ink-muted">
                {t('Hoàn thành một câu được chấm đúng khi đăng nhập để bắt đầu tích điểm.', 'Complete a correctly graded answer while signed in to start earning points.')}
              </p>
            </div>
          ) : (
            <div className="grid gap-5">
              <ol className="m-0 grid list-none items-end gap-5 pt-3 p-0 sm:grid-cols-3 sm:gap-4">
                {podium.map((entry, index) => {
                  const rankNum = (index + 1) as 1 | 2 | 3;
                  const isMe = Boolean(selfId) && entry.userId === selfId;
                  const delta = podiumDelta(index);
                  return (
                    <li
                      key={entry.userId}
                      data-rank={rankNum}
                      className={cx(
                        'lb-podium-card sketch-surface flex flex-col items-center rounded-card border-2 px-4 pb-5 pt-7 text-center',
                        index === 0 ? 'sm:order-2 sm:min-h-[17.5rem] sm:pt-9' : index === 1 ? 'sm:order-1 sm:min-h-[15.5rem]' : 'sm:order-3 sm:min-h-[14.75rem]',
                      )}
                    >
                      {rankNum === 1 && <span className="lb-podium-sheen" aria-hidden="true" />}
                      <span className="lb-rank-pin" aria-label={t(`Hạng ${entry.rank ?? rankNum}`, `Rank ${entry.rank ?? rankNum}`)}>
                        {number(entry.rank ?? rankNum)}
                      </span>
                      <div className="mt-1 flex justify-center">{avatar(entry, rankNum === 1 ? 'lg' : 'md', rankNum)}</div>
                      <h2 className="mb-0 mt-3.5 flex flex-wrap items-center justify-center gap-1.5 break-words text-learning font-bold text-ink">
                        <span>{entry.displayName}</span>
                        {isMe && (
                          <span className="inline-flex items-center rounded-full bg-action px-2 py-0.5 text-[0.68rem] font-bold leading-none text-action-ink">
                            {t('Bạn', 'You')}
                          </span>
                        )}
                      </h2>
                      {delta && (
                        <p className="mb-0 mt-1 text-xs font-semibold tabular-nums text-ink-muted">
                          {delta}
                        </p>
                      )}
                      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-control border-2 border-edge/35 bg-surface px-3 py-1 text-ui font-bold tabular-nums text-ink shadow-[1.5px_2px_0_color-mix(in_srgb,var(--app-edge)_25%,transparent)]">
                          <Icon size={16} className={metric === 'score' ? 'text-link' : 'text-[#d16317] dark:text-[#ffb454]'} aria-hidden="true" />
                          {number(value(entry))}
                          <span className="text-xs font-semibold text-ink-muted">{unit}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-control border border-edge/20 bg-surface/75 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-muted">
                          {metric === 'score' ? (
                            <>
                              <Flame size={13} className={entry.currentStreak > 0 ? 'text-[#d16317] dark:text-[#ffb454]' : 'opacity-50'} aria-hidden="true" />
                              {number(entry.currentStreak)} {t('ngày', 'd')}
                            </>
                          ) : (
                            <>
                              <Zap size={13} className="text-link" aria-hidden="true" />
                              {number(entry.totalScore)} {t('điểm', 'pts')}
                            </>
                          )}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {rivalryBanner && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border-2 border-edge/30 bg-surface px-4 py-3.5 shadow-[2px_3px_0_color-mix(in_srgb,var(--app-edge)_22%,transparent)] sm:px-5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-link">
                      <rivalryBanner.icon size={18} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-ui font-bold text-ink">{rivalryBanner.title}</p>
                      <p className="m-0 mt-0.5 text-caption text-ink-muted">{rivalryBanner.detail}</p>
                      <div className="lb-race-track mt-2 max-w-md" aria-hidden="true">
                        <span className="lb-race-fill" style={{ width: `${rivalryBanner.percent}%` }} />
                      </div>
                    </div>
                  </div>
                  <Link
                    href="/so-tay-tu-vung/bo-tu/"
                    className={cx(buttonBaseClass, buttonSizes.xs, buttonVariants.primary, 'shrink-0')}
                  >
                    {t('Luyện kiếm điểm', 'Earn points')}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              )}

              {listEntries.length > 0 && (
                <div className="overflow-hidden rounded-card border-2 border-edge bg-surface shadow-card dark:border-edge/85">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted/55 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-ink-muted sm:px-5">
                    <span>{t('Bảng xếp hạng chi tiết (#1–#10)', 'Full Top 10 standings')}</span>
                    <span className="tabular-nums">{t('So với Quán quân', 'vs. Leader')}</span>
                  </div>
                  <ol start={1} className="m-0 list-none divide-y divide-line p-0">
                    {listEntries.map((entry, idx) => (
                      <li key={entry.userId}>{row(entry, false, idx, true)}</li>
                    ))}
                  </ol>
                  {openSlots > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-edge/25 bg-paper/75 px-4 py-3 text-caption text-ink-muted sm:px-5">
                      <span>
                        <strong className="text-ink">#{data.entries.length + 1}–#10</strong> ·{' '}
                        {t(
                          `Còn ${openSlots} suất trống trong Top 10 — hoàn thành câu đúng để ghi tên lên bảng vàng!`,
                          `${openSlots} open spots left in the Top 10 — answer questions to claim a spot!`,
                        )}
                      </span>
                      <Link href="/ngu-phap/" className="font-semibold text-link underline underline-offset-4">
                        {t('Vào luyện ngay →', 'Start practising →')}
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </StableContent>

      <section aria-labelledby="your-rank" className="grid gap-3">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-line" aria-hidden="true" />
          <h2 id="your-rank" className="m-0 rounded-full border border-edge/25 bg-surface px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-ink-muted">
            {t('Vị trí của bạn', 'Your position')}
          </h2>
          <span className="h-px flex-1 bg-line" aria-hidden="true" />
        </div>
        <div className="overflow-hidden rounded-card border-2 border-link bg-surface shadow-[3px_3px_0_color-mix(in_srgb,var(--app-action)_45%,transparent)]">
          {!ready ? (
            <p className="m-0 p-5" role="status">{t('Đang tải tài khoản…', 'Loading account…')}</p>
          ) : !user ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <p className="m-0 text-ui">{t('Đăng nhập để lưu điểm và đua Top cùng mọi người.', 'Sign in to save points and join the leaderboard.')}</p>
              <Button variant="primary" onClick={signIn} size="sm">{t('Đăng nhập', 'Sign in')}</Button>
            </div>
          ) : data?.self ? (
            <div>
              {row(data.self, true, 0, false)}
              {selfMotivation && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-muted/55 px-4 py-2.5 sm:px-5">
                  <p className="m-0 flex items-center gap-2 text-caption font-medium text-ink-muted">
                    <Sparkles size={14} className="shrink-0 text-link" aria-hidden="true" />
                    <span>{selfMotivation}</span>
                  </p>
                  <Link href="/on-tap/" className="inline-flex items-center gap-1 text-xs font-bold text-link no-underline hover:underline">
                    {t('Ôn tập ngay', 'Review now')}
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <p className="m-0 p-5 text-ink-muted">
              {current?.error
                ? t('Vị trí của bạn sẽ hiện khi tải lại thành công.', 'Your position will appear when the leaderboard loads.')
                : busy
                  ? t('Đang tải vị trí…', 'Loading your position…')
                  : t('Bạn chưa có điểm. Bắt đầu từ một câu đúng nhé.', 'No points yet. Start with one correct answer.')}
            </p>
          )}
        </div>
      </section>

      <details className="group rounded-card border border-edge/25 bg-surface/90 px-5 py-3.5">
        <summary className="flex min-h-7 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2 text-sm">
            <HelpCircle size={16} className="text-link" aria-hidden="true" />
            {t('Cách tính điểm và chuỗi ngày học', 'Points and learning streaks')}
          </span>
          <ChevronDown size={16} className="shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-3 max-w-prose space-y-2 border-t border-line pt-3 text-ui text-ink-muted">
          <p className="m-0">{t('Mỗi từ hoặc câu ngữ pháp được máy chủ chấm đúng lần đầu cộng 1 điểm. Các chế độ luyện cùng một từ dùng chung điểm.', 'Each word or grammar exercise graded correct for the first time earns 1 point. Practice modes for the same word share this point.')}</p>
          <p className="m-0">{t('Chuỗi ngày học tính khi có câu được chấm đúng trong ngày, theo giờ Việt Nam. Học tiếp hôm nay để nối chuỗi từ hôm qua.', 'A day counts when you submit a correctly graded answer, using Vietnam time. Learn today to continue yesterday’s streak.')}</p>
          <p className="m-0">{t('Khi bằng điểm, chuỗi dài hơn được xếp trước. Ở bảng chuỗi ngày học, tổng điểm là tiêu chí tiếp theo.', 'Tied point totals are ordered by learning streak. Tied streaks are ordered by total points.')}</p>
          <p className="m-0">{t('Điểm được ghi nhận từ khi tính năng ra mắt. Thẻ lật và tự đánh dấu đã thuộc chưa tính điểm.', 'Points are recorded from feature launch. Flashcards and self-marked completion do not earn points.')}</p>
        </div>
      </details>
    </PageContainer>
  );
}
