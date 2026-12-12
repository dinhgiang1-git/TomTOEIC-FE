'use client';

import { StableContent } from './ui/stable-content';

import { Flame, RefreshCw, Trophy, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { loadLeaderboard, type LeaderboardEntry, type LeaderboardData, type LeaderboardMetric } from '../lib/leaderboard-api';
import { cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { LeaderboardSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { PageContainer } from './ui/page-container';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';
import { usePageTitle } from './ui-text';

export function Leaderboard() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const signIn = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => en ? english : vi;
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
      .then(data => { if (!controller.signal.aborted && id === requestId.current) setState({ key, data }); })
      .catch(() => { if (!controller.signal.aborted && id === requestId.current) setState({ key, error: true }); })
      .finally(() => { if (!controller.signal.aborted && id === requestId.current) setRefreshing(false); });
    return () => controller.abort();
  }, [ready, key, metric, user?.id, version]);
  const data = current?.data;
  const number = (value: number) => new Intl.NumberFormat(en ? 'en-GB' : 'vi-VN').format(value);
  const unit = metric === 'score' ? t('điểm', 'points') : t('ngày', 'days');
  const value = (entry: LeaderboardEntry) => metric === 'score' ? entry.totalScore : entry.currentStreak;
  const Icon = metric === 'score' ? Zap : Flame;

  function avatar(entry: LeaderboardEntry, large = false) {
    return <span className={cx('relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-edge bg-accent font-semibold text-accent-ink', large ? 'h-16 w-16 text-section' : 'h-11 w-11 text-ui')}>
      {entry.displayName.trim().slice(0, 1).toUpperCase() || '?'}
      {entry.avatarUrl && <img src={entry.avatarUrl} alt="" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" onError={event => { event.currentTarget.hidden = true; }} />}
    </span>;
  }
  function row(entry: LeaderboardEntry, self = false) {
    return <div key={entry.userId} className={cx('flex min-w-0 items-center gap-3 px-4 py-4 sm:gap-4 sm:px-5', self && 'bg-accent/50')}>
      <span className="w-10 shrink-0 text-ui font-semibold tabular-nums">{entry.rank == null ? '—' : '#' + number(entry.rank)}</span>
      {avatar(entry)}
      <div className="min-w-0 flex-1">
        <p className="m-0 break-words font-semibold">{entry.displayName}{self && <span className="ml-2 text-caption font-normal text-link">{t('Bạn', 'You')}</span>}</p>
        <p className="m-0 text-caption text-ink-muted">{metric === 'score' ? number(entry.currentStreak) + ' ' + t('ngày liên tiếp', 'day streak') : number(entry.totalScore) + ' ' + t('điểm', 'points')}</p>
      </div>
      <span className="flex shrink-0 items-center gap-1.5 font-semibold tabular-nums"><Icon size={17} aria-hidden="true" />{number(value(entry))}<span className="sr-only"> {unit}</span></span>
    </div>;
  }
  const podium = data?.entries.slice(0, 3) ?? [];
  return <PageContainer className="grid gap-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="m-0 flex items-center gap-3 text-page font-bold"><Trophy size={28} aria-hidden="true" />{title}</h1><p className="mb-0 mt-2 text-ink-muted">{t('Ghi nhận từng câu đúng, giữ nhịp học mỗi ngày.', 'Every correct answer counts. Keep learning each day.')}</p></div>
      <Button size="sm" onClick={() => setVersion(v => v + 1)} disabled={refreshing || !ready}><RefreshCw size={17} className={refreshing ? 'animate-spin motion-reduce:animate-none' : undefined} aria-hidden="true" />{t('Làm mới', 'Refresh')}</Button>
    </header>
    <SegmentedControl count={2} activeIndex={metric === 'score' ? 0 : 1} role="group" aria-label={t('Xếp hạng theo', 'Rank by')} className="w-full justify-self-start sm:w-auto">
      {(['score', 'streak'] as const).map((item, index) => {
        const TabIcon = index === 0 ? Zap : Flame;
        return <button key={item} type="button" aria-pressed={metric === item} onClick={() => setMetric(item)} className={cx(segmentButtonClass, 'min-h-11 px-4 py-3 sm:px-6', metric === item && 'text-action-ink')}><TabIcon size={18} aria-hidden="true" />{index === 0 ? t('Tổng điểm', 'Total points') : t('Chuỗi ngày học', 'Learning streak')}</button>;
      })}
    </SegmentedControl>
    <StableContent key={user?.id ?? 'guest'} pending={busy}>
    <section aria-label={t('Top 10 học viên', 'Top 10 learners')} aria-busy={busy || refreshing} className="min-h-[24rem]">
      {busy ? <LeaderboardSkeleton label={t('Đang tải bảng xếp hạng…', 'Loading leaderboard…')} />
        : current?.error ? <div role="alert" className="grid min-h-[24rem] content-center justify-items-center gap-4 rounded-card border border-line bg-surface"><p className="m-0">{t('Chưa tải được bảng xếp hạng. Bạn thử lại nhé.', 'Could not load the leaderboard. Please try again.')}</p><Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button></div>
        : !data?.entries.length ? <div className="grid min-h-[24rem] content-center justify-items-center gap-2 rounded-card border border-edge bg-surface px-5 text-center"><Trophy size={32} className="mb-2 text-link" aria-hidden="true" /><h2 className="m-0 text-section font-bold">{t('Bảng xếp hạng đang chờ người mở đầu', 'Be the first on the leaderboard')}</h2><p className="m-0 max-w-prose text-ink-muted">{t('Hoàn thành một câu được chấm đúng khi đăng nhập để bắt đầu tích điểm.', 'Complete a correctly graded answer while signed in to start earning points.')}</p></div>
        : <div className="grid gap-5">
          <ol className="m-0 grid list-none items-end gap-3 p-0 sm:grid-cols-3 sm:gap-4">
            {podium.map((entry, index) => <li key={entry.userId} className={cx('sketch-surface rounded-card border-2 border-edge bg-surface p-5 text-center shadow-card dark:border-edge/85', index === 0 ? 'sm:order-2 sm:pt-8' : index === 1 ? 'sm:order-1' : 'sm:order-3 sm:pt-2')}>
              <p className="mb-3 mt-0 text-ui font-bold text-link">#{number(entry.rank ?? index + 1)}</p>
              <div className="flex justify-center">{avatar(entry, true)}</div>
              <h2 className="mb-1 mt-3 break-words text-learning font-semibold">{entry.displayName}</h2>
              <p className="m-0 text-caption text-ink-muted">{metric === 'score' ? number(entry.currentStreak) + ' ' + t('ngày liên tiếp', 'day streak') : number(entry.totalScore) + ' ' + t('điểm', 'points')}</p>
              <p className="mb-0 mt-4 inline-flex items-center gap-2 text-section font-bold tabular-nums"><Icon size={20} aria-hidden="true" />{number(value(entry))}<span className="text-ui font-normal">{unit}</span></p>
            </li>)}
          </ol>
          {data.entries.length > 3 && <ol start={4} className="m-0 list-none divide-y divide-line overflow-hidden rounded-card border border-edge bg-surface p-0">{data.entries.slice(3).map(entry => <li key={entry.userId}>{row(entry)}</li>)}</ol>}
          <p className="m-0 text-right text-caption text-ink-muted">{number(data.participantCount)} {t('học viên có điểm', 'learners with points')}</p>
        </div>}
    </section>
    </StableContent>
    <section aria-labelledby="your-rank">
      <h2 id="your-rank" className="mb-3 mt-0 text-learning font-semibold">{t('Vị trí của bạn', 'Your position')}</h2>
      <div className="overflow-hidden rounded-card border border-edge bg-surface">
        {!ready ? <p className="m-0 p-5" role="status">{t('Đang tải tài khoản…', 'Loading account…')}</p> : !user ? <div className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="m-0">{t('Đăng nhập để lưu điểm và xem vị trí của bạn.', 'Sign in to save points and see your position.')}</p><Button onClick={signIn} size="sm">{t('Đăng nhập', 'Sign in')}</Button></div>
          : data?.self ? row(data.self, true) : <p className="m-0 p-5 text-ink-muted">{current?.error ? t('Vị trí của bạn sẽ hiện khi tải lại thành công.', 'Your position will appear when the leaderboard loads.') : busy ? t('Đang tải vị trí…', 'Loading your position…') : t('Bạn chưa có điểm. Bắt đầu từ một câu đúng nhé.', 'No points yet. Start with one correct answer.')}</p>}
      </div>
    </section>
    <details className="rounded-control border-l-2 border-warning bg-warning/10 px-5 py-4">
      <summary className="min-h-7 cursor-pointer font-semibold">{t('Cách tính điểm và chuỗi ngày học', 'Points and learning streaks')}</summary>
      <div className="mt-3 max-w-prose space-y-2 text-ui text-ink-muted">
        <p>{t('Mỗi từ hoặc câu ngữ pháp được máy chủ chấm đúng lần đầu cộng 1 điểm. Các chế độ luyện cùng một từ dùng chung điểm.', 'Each word or grammar exercise graded correct for the first time earns 1 point. Practice modes for the same word share this point.')}</p>
        <p>{t('Chuỗi ngày học tính khi có câu được chấm đúng trong ngày, theo giờ Việt Nam. Học tiếp hôm nay để nối chuỗi từ hôm qua.', 'A day counts when you submit a correctly graded answer, using Vietnam time. Learn today to continue yesterday’s streak.')}</p>
        <p>{t('Khi bằng điểm, chuỗi dài hơn được xếp trước. Ở bảng chuỗi ngày học, tổng điểm là tiêu chí tiếp theo.', 'Tied point totals are ordered by learning streak. Tied streaks are ordered by total points.')}</p>
        <p>{t('Điểm được ghi nhận từ khi tính năng ra mắt. Thẻ lật và tự đánh dấu đã thuộc chưa tính điểm.', 'Points are recorded from feature launch. Flashcards and self-marked completion do not earn points.')}</p>
      </div>
    </details>
  </PageContainer>;
}
