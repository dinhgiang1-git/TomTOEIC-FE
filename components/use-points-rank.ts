import { useEffect, useState } from 'react';
import { loadLeaderboard, type LeaderboardEntry } from '../lib/leaderboard-api';
import { TOP_LIMIT } from '../lib/leaderboard-race';

const rankEvent = 'tomtoeic:points-rank';

export function publishPointsRank(entry: LeaderboardEntry) {
  window.dispatchEvent(new CustomEvent(rankEvent, { detail: entry }));
}

// One subscription for both the sidebar and mobile drawer.
export function usePointsRank(userId?: string) {
  const [current, setCurrent] = useState<{ userId: string; rank: number | null }>();
  useEffect(() => {
    if (!userId) {
      setCurrent(undefined);
      return;
    }
    let pending: AbortController | undefined;
    function receive(event: Event) {
      const entry = (event as CustomEvent<LeaderboardEntry>).detail;
      if (entry.userId !== userId) return;
      pending?.abort();
      setCurrent({ userId: entry.userId, rank: entry.rank });
    }
    function refresh() {
      if (document.hidden) return;
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      loadLeaderboard('score', true, controller.signal)
        .then(({ self }) => {
          if (!controller.signal.aborted && self && self.userId === userId) {
            setCurrent({ userId: self.userId, rank: self.rank });
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setCurrent(undefined);
        });
    }
    window.addEventListener(rankEvent, receive);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 120_000);
    refresh();
    return () => {
      pending?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener(rankEvent, receive);
    };
  }, [userId]);
  const rank = current && current.userId === userId ? current.rank : null;
  return rank && rank > 0 && rank <= TOP_LIMIT ? rank : undefined;
}
