import type { LeaderboardData, LeaderboardEntry, LeaderboardMetric } from './leaderboard-api';

export const TOP_LIMIT = 15;

export function metricValue(entry: LeaderboardEntry, metric: LeaderboardMetric) {
  return metric === 'score' ? entry.totalScore : entry.currentStreak;
}

// Only the top entries and the current learner are available. Never invent a hidden neighbour.
export function nextRival({ entries, self }: LeaderboardData) {
  if (!self || self.rank === 1) return entries[1];
  const target = self.rank == null ? TOP_LIMIT : Math.min(TOP_LIMIT, self.rank - 1);
  return entries.find(entry => entry.rank === target);
}

// Match the secondary sort in LeaderboardService. On an exact tie aim for an outright lead.
export function targetValue(
  rival: LeaderboardEntry,
  self: LeaderboardEntry,
  metric: LeaderboardMetric
) {
  const other = metric === 'score' ? 'streak' : 'score';
  return (
    metricValue(rival, metric) + (metricValue(self, other) > metricValue(rival, other) ? 0 : 1)
  );
}

export function rankChanges(previous: LeaderboardData | undefined, next: LeaderboardData) {
  const changes = new Map<string, number>();
  if (!previous) return changes;
  const ranks = (board: LeaderboardData) =>
    board.self ? [...board.entries, board.self] : board.entries;
  const before = new Map(ranks(previous).map(entry => [entry.userId, entry.rank]));
  for (const entry of ranks(next)) {
    const oldRank = before.get(entry.userId);
    if (oldRank && entry.rank && entry.rank !== oldRank)
      changes.set(entry.userId, oldRank - entry.rank);
  }
  return changes;
}
