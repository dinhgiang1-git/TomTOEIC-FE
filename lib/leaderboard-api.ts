'use client';

import { apiUrl, auth } from './auth';
import { ApiError, type WordState, type UnitProgress } from './vocabulary-api';
import { notifyVocabularyProgressChanged } from './vocabulary-progress-events';

export type LeaderboardMetric = 'score' | 'streak';
export type LeaderboardEntry = {
  rank: number | null;
  userId: string;
  displayName: string;
  avatarUrl?: string;
  totalScore: number;
  currentStreak: number;
};
export type LeaderboardData = {
  entries: LeaderboardEntry[];
  self?: LeaderboardEntry;
  participantCount: number;
};
type EntryDto = Omit<LeaderboardEntry, 'totalScore'> & { totalPoints: number };
type LeaderboardDto = { top: EntryDto[]; me?: EntryDto; totalParticipants: number };
export async function loadLeaderboard(
  metric: LeaderboardMetric,
  signedIn: boolean,
  signal: AbortSignal
): Promise<LeaderboardData> {
  const path = '/api/leaderboard?type=' + (metric === 'score' ? 'points' : 'streak');
  const init = {
    cache: 'no-store' as const,
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  };
  const response = signedIn ? await auth.fetch(path, init) : await fetch(apiUrl + path, init);
  if (!response.ok) throw new ApiError(response.status, 'Chưa tải được bảng xếp hạng.');
  const data = (await response.json()) as LeaderboardDto;
  const entry = (item: EntryDto): LeaderboardEntry => ({ ...item, totalScore: item.totalPoints });
  return {
    entries: data.top.map(entry),
    self: data.me ? entry(data.me) : undefined,
    participantCount: data.totalParticipants,
  };
}
export async function checkVocabularyForPoints(
  wordId: string,
  mode: 'choice' | 'typing' | 'fill' | 'dictation',
  answer: string,
  durationMs?: number,
  unitId?: string,
  selectedOptionId?: string
) {
  const response = await auth.fetch(
    '/api/vocabulary/words/' + encodeURIComponent(wordId) + '/check',
    {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, answer, durationMs, unitId, selectedOptionId }),
    }
  );
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      typeof problem?.detail === 'string' ? problem.detail : 'Chưa lưu được kết quả.'
    );
  }
  const result = (await response.json()) as {
    correct: boolean;
    referenceAnswer: string;
    pointsAwarded: number;
    state?: WordState | null;
    progress?: UnitProgress;
  };
  notifyVocabularyProgressChanged();
  return result;
}
