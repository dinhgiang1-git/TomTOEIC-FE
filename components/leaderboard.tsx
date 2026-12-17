'use client';

import { StableContent } from './ui/stable-content';

import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Flame,
  HelpCircle,
  RefreshCw,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { publishPointsRank } from './use-points-rank';
import {
  loadLeaderboard,
  type LeaderboardEntry,
  type LeaderboardData,
  type LeaderboardMetric,
} from '../lib/leaderboard-api';
import { buttonBaseClass, buttonSizes, buttonVariants, cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { LeaderboardSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { PageContainer } from './ui/page-container';
import { SegmentedControl } from './ui/segmented-control';
import { Dialog } from './ui/dialog';
import { Medal, Stadium, WinnerCrown } from './leaderboard-stage';
import {
  TOP_LIMIT,
  metricValue,
  nextRival,
  rankChanges,
  targetValue,
} from '../lib/leaderboard-race';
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

function Avatar({ entry }: { entry: LeaderboardEntry }) {
  return (
    <span
      className={cx('lb-avatar', avatarPalette(entry.userId || entry.displayName))}
      aria-hidden="true"
    >
      {entry.displayName.trim().slice(0, 1).toUpperCase() || '?'}
      {entry.avatarUrl && (
        <img
          key={entry.avatarUrl}
          src={entry.avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={event => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}

function Count({ amount, locale }: { amount: number; locale: string }) {
  const label = useRef<HTMLSpanElement>(null);
  const format = new Intl.NumberFormat(locale);
  useEffect(() => {
    const el = label.current;
    if (!el || !amount || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const formatter = new Intl.NumberFormat(locale);
    const start = performance.now();
    let frame = 0;
    function tick(now: number) {
      const fraction = Math.min(1, Math.max(0, (now - start) / 720));
      if (!el) return;
      el.textContent = formatter.format(Math.round(amount * (1 - (1 - fraction) ** 3)));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount, locale]);
  return (
    <>
      <span aria-hidden="true" ref={label}>
        {format.format(amount)}
      </span>
      <span className="sr-only">{format.format(amount)}</span>
    </>
  );
}

export function Leaderboard() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const signIn = useAuthModal();
  const en = preferences.language === 'en';
  const locale = en ? 'en-GB' : 'vi-VN';
  const number = new Intl.NumberFormat(locale).format;
  const t = (vi: string, english: string) => (en ? english : vi);
  const title = t('Bảng xếp hạng', 'Leaderboard');
  usePageTitle(title);
  const [metric, setMetric] = useState<LeaderboardMetric>('score');
  const [version, setVersion] = useState(0);
  const [selection, select] = useState<string>();
  const [state, setState] = useState<{
    key: string;
    data?: LeaderboardData;
    changes?: Map<string, number>;
    error?: boolean;
    revision?: number;
  }>({ key: '' });
  const [refreshing, setRefreshing] = useState(false);
  const key = (user?.id ?? 'guest') + ':' + metric;
  const current = key === state.key ? state : undefined;
  const data = current?.data;
  const busy = !data && !current?.error;
  const score = metric === 'score';
  const Icon = score ? Zap : Flame;
  const value = (entry: LeaderboardEntry) => metricValue(entry, metric);
  const unit = (n: number, points = score) =>
    points ? t('điểm', n === 1 ? 'point' : 'points') : t('ngày', n === 1 ? 'day' : 'days');
  const amount = (n: number, points = score) => number(n) + ' ' + unit(n, points);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const { signal } = controller;
    setRefreshing(true);
    loadLeaderboard(metric, Boolean(user), signal)
      .then(result => {
        if (!signal.aborted && metric === 'score' && result.self) publishPointsRank(result.self);
        if (!signal.aborted)
          setState(previous => ({
            key,
            data: result,
            revision: version,
            changes: rankChanges(previous.key === key ? previous.data : undefined, result),
          }));
      })
      .catch(() => {
        if (!signal.aborted)
          setState(previous => ({ ...(previous.key === key ? previous : {}), key, error: true }));
      })
      .finally(() => {
        if (!signal.aborted) setRefreshing(false);
      });
    return () => controller.abort();
  }, [ready, key, metric, user?.id, version]);

  const entries = data?.entries ?? [];
  const first = entries[0];
  const self = data?.self;
  const rival = data && nextRival(data);
  const leaderValue = first ? value(first) : 0;
  const isMe = (entry: LeaderboardEntry) => entry.userId === user?.id;
  const chosen = entries.find(entry => entry.userId === selection);
  const left = self ?? first;
  const right = chosen && chosen.userId === left?.userId ? rival : chosen;
  const change = self && current?.changes?.get(self.userId);
  const refresh = () => setVersion(v => v + 1);
  const action = cx(buttonBaseClass, buttonSizes.sm, buttonVariants.primary);
  const compete = user ? (
    <Link href="/so-tay-tu-vung/bo-tu/" className={action}>
      {t('Luyện kiếm điểm', 'Earn points')}
      <ArrowRight aria-hidden />
    </Link>
  ) : (
    <Button
      size="sm"
      variant="primary"
      onClick={() => {
        select(undefined);
        signIn();
      }}
    >
      {t('Đăng nhập', 'Sign in')}
      <ArrowRight aria-hidden />
    </Button>
  );

  function movement(entry: LeaderboardEntry) {
    const shift = current?.changes?.get(entry.userId);
    if (!shift) return null;
    const label = shift > 0 ? t('Tăng ', 'Up ') : t('Giảm ', 'Down ');
    const info =
      label + number(Math.abs(shift)) + t(' hạng so với lần làm mới trước', ' since last refresh');
    return (
      <span className="lb-movement" data-up={shift > 0} aria-label={info} title={info}>
        {shift > 0 ? '▲' : '▼'}
        {number(Math.abs(shift))}
      </span>
    );
  }

  function playerName(entry: LeaderboardEntry) {
    return (
      <span className="lb-name">
        <strong title={entry.displayName}>{entry.displayName}</strong>
        {isMe(entry) && <small>{t('Bạn', 'You')}</small>}
      </span>
    );
  }

  function podiumPlayer(entry: LeaderboardEntry, index: number) {
    const rank = index + 1;
    const neighbour = entries[index ? index - 1 : 1];
    const difference = neighbour ? Math.abs(value(entry) - value(neighbour)) : 0;
    const gap = !neighbour
      ? t('Đang dẫn đầu', 'In the lead')
      : !difference
        ? t('Ngang bằng #', 'Level with #') + neighbour.rank
        : index
          ? t('Cách #', 'Behind #') + index + ' · ' + amount(difference)
          : t('Dẫn trước ', 'Ahead by ') + amount(difference);
    return (
      <button
        type="button"
        className="lb-winner"
        data-rank={rank}
        key={entry.userId}
        onClick={() => select(entry.userId)}
        aria-haspopup="dialog"
      >
        <span className="sr-only">
          {t('Hạng ', 'Rank ')}
          {rank} ·{' '}
        </span>
        <span className="lb-portrait">
          {rank === 1 && <WinnerCrown />}
          <Avatar entry={entry} />
          <Medal rank={rank} />
        </span>
        {playerName(entry)}
        <span className="lb-gap">{gap}</span>
        <span className="lb-step">
          <span className="lb-total">
            <Icon size={21} className="fill-current" aria-hidden />
            <b>
              <Count amount={value(entry)} locale={locale} />
            </b>{' '}
            {unit(value(entry))}
          </span>
          <span className="lb-secondary">
            {score ? <Flame size={14} aria-hidden /> : <Zap size={14} aria-hidden />}
            {score ? amount(entry.currentStreak, false) : amount(entry.totalScore, true)}
          </span>
        </span>
      </button>
    );
  }

  function personalGoal() {
    const rank = self?.rank;
    let headline = t('Ghi tên bạn vào bảng xếp hạng', 'Join the leaderboard');
    let detail = t(
      'Đăng nhập rồi trả lời đúng để nhận điểm đầu tiên.',
      'Sign in and answer correctly to earn your first point.'
    );
    if (user && !rank) {
      headline = t('Chinh phục điểm đầu tiên', 'Earn your first point');
      detail = t(
        'Trả lời đúng một từ mới hoặc một câu ngữ pháp để bắt đầu.',
        'Get a new word or grammar question right to start.'
      );
    }
    if (self && rank === 1) {
      const lead = rival ? value(self) - value(rival) : 0;
      headline = t('Bạn đang dẫn đầu!', 'You’re in the lead!');
      detail = !rival
        ? t('Tiếp tục học để giữ vững ngôi đầu.', 'Keep practising to defend your lead.')
        : lead
          ? t('Bạn hơn ', 'You lead ') + rival.displayName + t(' ', ' by ') + amount(lead) + '.'
          : t('Bạn và ', 'You and ') +
            rival.displayName +
            t(' đang cùng có ', ' have the same total of ') +
            amount(value(self)) +
            '.';
      const step = score ? 10 : 7;
      const remaining = step - (value(self) % step);
      detail +=
        t(' Còn ', ' Just ') +
        amount(remaining) +
        t(' nữa để chạm mốc ', ' to reach ') +
        number(value(self) + remaining) +
        '.';
    } else if (self && rank && rival) {
      const target = targetValue(rival, self, metric);
      headline =
        rank > TOP_LIMIT
          ? t('Mục tiêu vào Top ' + TOP_LIMIT, 'Aim for the Top ' + TOP_LIMIT)
          : t('Chinh phục hạng #', 'Chase rank #') + rival.rank;
      detail = score
        ? t('Thêm ', 'Earn ') +
          amount(target - value(self)) +
          t(' để vượt ', ' more to pass ') +
          rival.displayName +
          t(' ở mốc hiện tại.', ' at their current score.')
        : t('Mục tiêu chuỗi ', 'Streak target of ') +
          amount(target) +
          t(' để vượt mốc hiện tại của ', ' to beat the current mark set by ') +
          rival.displayName +
          '.';
    }
    return (
      <section className="lb-goal" aria-label={t('Vị trí của bạn', 'Your position')}>
        <div className="lb-place">
          {self ? <Avatar entry={self} /> : <Target size={32} aria-hidden />}
          <div>
            <small>{t('Hạng của bạn', 'Your rank')}</small>
            <strong>
              {rank ? '#' + number(rank) : t('Chưa xếp hạng', 'Unranked')} {self && movement(self)}
            </strong>
          </div>
        </div>
        <div className="lb-aim">
          <strong>{headline}</strong>
          <p>{detail}</p>
          {self && (
            <span className="lb-stats">
              <Zap size={14} aria-hidden />
              {amount(self.totalScore, true)}
              <Flame size={14} aria-hidden />
              {amount(self.currentStreak, false)}
            </span>
          )}
        </div>
        <div className="lb-actions">{compete}</div>
      </section>
    );
  }

  function standings() {
    const slots = TOP_LIMIT - entries.length;
    return (
      <section className="lb-standings">
        <div className="lb-head">
          <h2>
            <Trophy size={19} aria-hidden />
            {t('Bảng vàng Top ' + TOP_LIMIT, 'Top ' + TOP_LIMIT + ' standings')}
          </h2>
          <span>
            <Swords size={16} aria-hidden />
            {t('Chọn học viên để so tài', 'Select a learner to compare')}
          </span>
        </div>
        <ol>
          {entries.map((entry, i) => {
            const streak = entry.currentStreak;
            const ratio = leaderValue ? (100 * value(entry)) / leaderValue : 0;
            return (
              <li
                key={entry.userId}
                data-rank={entry.rank}
                data-me={isMe(entry)}
                style={{ animationDelay: i * 38 + 'ms' }}
              >
                <button
                  type="button"
                  className="lb-row"
                  aria-haspopup="dialog"
                  onClick={() => select(entry.userId)}
                >
                  <span className="lb-rank">
                    {i < 3 ? (
                      <>
                        <Medal rank={i + 1} />
                        <span className="sr-only">#{entry.rank}</span>
                      </>
                    ) : (
                      '#' + entry.rank
                    )}
                  </span>
                  <Avatar entry={entry} />
                  <span className="lb-identity">
                    {playerName(entry)}
                    {movement(entry)}
                    {streak >= 7 && (
                      <span className="lb-hot">
                        <Flame size={13} aria-hidden />
                        {streak >= 14 ? '14+' : '7+'}
                      </span>
                    )}
                  </span>
                  <span className="lb-track" aria-hidden="true">
                    <span style={{ width: ratio + '%' }} />
                  </span>
                  <span className="lb-minor">
                    {score ? <Flame size={15} aria-hidden /> : <Zap size={15} aria-hidden />}
                    {score ? amount(streak, false) : amount(entry.totalScore, true)}
                  </span>
                  <strong className="lb-major">
                    <Icon size={17} aria-hidden />
                    {amount(value(entry))}
                  </strong>
                  <ChevronRight className="lb-arrow" size={17} aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
        {slots > 0 && (
          <div className="lb-slots">
            <span>
              {t('Còn ', '')}
              {slots}
              {t(
                ' vị trí trống trong Top ' + TOP_LIMIT,
                slots === 1
                  ? ' place left in the Top ' + TOP_LIMIT
                  : ' places left in the Top ' + TOP_LIMIT
              )}
            </span>
            <Link href="/ngu-phap/">
              {t('Luyện ngữ pháp', 'Practise grammar')} <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        )}
      </section>
    );
  }

  function comparison() {
    if (!left || !chosen) return null;
    const player = (entry: LeaderboardEntry) => (
      <div className="lb-contender">
        <Avatar entry={entry} />
        {playerName(entry)}
        <small>
          {entry.rank ? t('Hạng #', 'Rank #') + entry.rank : t('Chưa xếp hạng', 'Unranked')}
        </small>
      </div>
    );
    return (
      <>
        <h2 id="lb-compare">{right ? t('So tài', 'Head to head') : t('Thành tích', 'Results')}</h2>
        <div className="lb-versus">
          {player(left)}
          {right && (
            <>
              <b>VS</b>
              {player(right)}
            </>
          )}
        </div>
        {(['score', 'streak'] as const).map(item => {
          const a = metricValue(left, item);
          const b = right ? metricValue(right, item) : 0;
          const Stat = item === 'score' ? Zap : Flame;
          return (
            <div className="lb-match" key={item}>
              <div>
                <b>{number(a)}</b>
                <span>
                  <Stat size={16} aria-hidden />
                  {item === 'score'
                    ? t('Tổng điểm', 'Points')
                    : t('Chuỗi ngày học', 'Learning streak')}
                </span>
                {right && <b>{number(b)}</b>}
              </div>
              <div className="lb-split" aria-hidden="true">
                <span style={{ width: (100 * a) / (a + b || 1) + '%' }} />
                <span style={{ width: (100 * b) / (a + b || 1) + '%' }} />
              </div>
            </div>
          );
        })}
        {right && (
          <p>
            {value(left) === value(right)
              ? t('Cả hai cùng có ', 'Both have ') + amount(value(left)) + '.'
              : (value(left) > value(right) ? left : right).displayName +
                t(' dẫn trước ', ' leads by ') +
                amount(Math.abs(value(left) - value(right))) +
                '.'}
          </p>
        )}
        {compete}
      </>
    );
  }

  return (
    <PageContainer className="lb-board">
      <header className="lb-header">
        <h1>
          <Trophy aria-hidden />
          {title}
        </h1>
        <Button size="sm" onClick={refresh} disabled={refreshing || !ready}>
          <RefreshCw
            size={16}
            className={refreshing ? 'motion-safe:animate-spin' : undefined}
            aria-hidden
          />
          {t('Làm mới', 'Refresh')}
        </Button>
      </header>
      <div className="lb-tools">
        <SegmentedControl
          size="sm"
          layout="auto"
          count={2}
          activeIndex={score ? 0 : 1}
          role="group"
          aria-label={t('Xếp hạng theo', 'Rank by')}
        >
          <button type="button" onClick={() => setMetric('score')}>
            <Zap size={16} aria-hidden />
            {t('Tổng điểm', 'Total points')}
          </button>
          <button type="button" onClick={() => setMetric('streak')}>
            <Flame size={16} aria-hidden />
            {t('Chuỗi ngày học', 'Learning streak')}
          </button>
        </SegmentedControl>
      </div>
      <StableContent
        key={user?.id ?? 'guest'}
        pending={busy}
        reserve="pending"
        label={t('Đang cập nhật bảng xếp hạng…', 'Updating leaderboard…')}
      >
        <section
          className="lb-results"
          aria-busy={busy || refreshing}
          aria-label={t('Thứ hạng', 'Rankings')}
        >
          {busy && (
            <LeaderboardSkeleton label={t('Đang tải bảng xếp hạng…', 'Loading leaderboard…')} />
          )}
          {current?.error && (
            <div role="alert" className="lb-error">
              <p>
                {data
                  ? t(
                      'Chưa thể làm mới. Đang hiển thị kết quả lần trước.',
                      'Refresh failed. Showing the previous results.'
                    )
                  : t('Chưa tải được bảng xếp hạng.', 'Could not load rankings.')}
              </p>
              <Button size="sm" onClick={refresh} disabled={refreshing}>
                {t('Thử lại', 'Try again')}
              </Button>
            </div>
          )}
          {data && (
            <>
              <div
                key={key + '-' + current?.revision}
                className="lb-arena"
                data-count={Math.min(entries.length, 3)}
                aria-label={t('Bục vinh danh', 'Podium')}
                role="group"
              >
                <Stadium celebrate={Boolean(change && change > 0)} />
                {first ? (
                  <div className="lb-podium">{entries.slice(0, 3).map(podiumPlayer)}</div>
                ) : (
                  <div className="lb-empty">
                    <Trophy size={54} aria-hidden />
                    <h2>{t('Ai sẽ giành vị trí đầu tiên?', 'Who will take the lead?')}</h2>
                    <p>
                      {t(
                        'Bục vinh danh đang chờ học viên đầu tiên có điểm.',
                        'The podium is waiting for its first scorer.'
                      )}
                    </p>
                  </div>
                )}
              </div>
              <span className="sr-only" role="status">
                {change && change > 0
                  ? t('Bạn đã tăng ', 'You climbed ') + change + t(' hạng', ' places')
                  : ''}
              </span>
              {personalGoal()}
              {first && standings()}
            </>
          )}
        </section>
      </StableContent>
      <Dialog
        open={Boolean(chosen)}
        onClose={() => select(undefined)}
        ariaLabelledBy="lb-compare"
        closeLabel={t('Đóng', 'Close')}
        className="lb-dialog"
      >
        {comparison()}
      </Dialog>
      <details className="group rounded-card border border-edge/25 bg-surface/90 px-5 py-3.5">
        <summary className="flex min-h-7 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2 text-sm">
            <HelpCircle size={16} className="text-link" aria-hidden="true" />
            {t('Cách tính điểm và chuỗi ngày học', 'Points and learning streaks')}
          </span>
          <ChevronDown
            size={16}
            className="shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="mt-3 max-w-prose space-y-2 border-t border-line pt-3 text-ui text-ink-muted">
          <p className="m-0">
            {t(
              'Mỗi nội dung đủ điều kiện được chấm đúng lần đầu cộng 1 điểm. Luyện lại cùng một từ ở chế độ khác không cộng thêm điểm.',
              'Each eligible item earns one point the first time it is graded correct. Practice modes for the same word share this point.'
            )}
          </p>
          <p className="m-0">
            {t(
              'Chuỗi ngày học tính khi có câu được chấm đúng trong ngày, theo giờ Việt Nam. Học tiếp hôm nay để nối chuỗi từ hôm qua.',
              'A day counts when you submit a correctly graded answer, using Vietnam time. Learn today to continue yesterday’s streak.'
            )}
          </p>
          <p className="m-0">
            {t(
              'Khi bằng điểm, chuỗi dài hơn được xếp trước. Ở bảng chuỗi ngày học, tổng điểm là tiêu chí tiếp theo.',
              'Tied point totals are ordered by learning streak. Tied streaks are ordered by total points.'
            )}
          </p>
          <p className="m-0">
            {t(
              'Thẻ lật và tự đánh dấu đã thuộc chưa tính điểm.',
              'Flashcards and self-marked completion do not earn points.'
            )}
          </p>
        </div>
      </details>
    </PageContainer>
  );
}
