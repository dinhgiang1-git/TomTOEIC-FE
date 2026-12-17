import { auth } from './auth';
import { ApiError, type ApiWord } from './vocabulary-api';
import { notifyReviewsChanged } from './review-events';

export type ReviewRating = 1 | 2 | 3 | 4;
export type ReviewState = 'NEW' | 'LEARNING' | 'REVIEW' | 'RELEARNING';
export type ReviewInterval = {
  rating: ReviewRating;
  label: string;
  intervalSeconds: number;
  scheduledDays: number;
  nextState: ReviewState;
  dueAt: string;
};
export type ReviewSnapshot = {
  id: string;
  wordId: string;
  revision: number;
  state: ReviewState;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  dueAt: string;
  lastReviewedAt?: string | null;
};
export type ReviewCard = ReviewSnapshot & { word: ApiWord; nextIntervals: ReviewInterval[] };
export type ReviewQueue = {
  asOf: string;
  timezone: string;
  dueCount: number;
  newCount: number;
  reviewedToday: number;
  reviewCountToday: number;
  nextDueAt?: string | null;
  items: ReviewCard[];
};
export type ReviewSubmission = {
  rating: ReviewRating;
  durationMs?: number;
  requestId: string;
  expectedRevision: number;
};
export type ReviewReceipt = {
  card: ReviewSnapshot;
  nextIntervals: ReviewInterval[];
  pointsAwarded: number;
};
const states = ['NEW', 'LEARNING', 'REVIEW', 'RELEARNING'];
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object');
const nonnegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const instant = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));
function snapshot(value: unknown): value is ReviewSnapshot & Record<string, unknown> {
  return (
    object(value) &&
    typeof value.id === 'string' &&
    typeof value.wordId === 'string' &&
    nonnegative(value.revision) &&
    Number.isInteger(value.revision) &&
    states.includes(String(value.state)) &&
    instant(value.dueAt)
  );
}
function intervals(value: unknown): value is ReviewInterval[] {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    new Set(value.map(item => item?.rating)).size === 4 &&
    value.every(
      item =>
        object(item) &&
        [1, 2, 3, 4].includes(Number(item.rating)) &&
        typeof item.rating === 'number' &&
        nonnegative(item.intervalSeconds) &&
        nonnegative(item.scheduledDays) &&
        states.includes(String(item.nextState)) &&
        instant(item.dueAt)
    )
  );
}
export function parseReviewQueue(value: unknown): ReviewQueue {
  if (
    !object(value) ||
    !instant(value.asOf) ||
    typeof value.timezone !== 'string' ||
    !['dueCount', 'newCount', 'reviewedToday', 'reviewCountToday'].every(key =>
      nonnegative(value[key])
    ) ||
    !Array.isArray(value.items) ||
    (value.nextDueAt != null && !instant(value.nextDueAt)) ||
    !value.items.every(
      item =>
        object(item) &&
        snapshot(item) &&
        object(item.word) &&
        item.word.id === item.wordId &&
        typeof item.word.term === 'string' &&
        typeof item.word.meaning === 'string' &&
        intervals(item.nextIntervals)
    )
  )
    throw new Error('Invalid review queue');
  return value as ReviewQueue;
}
export async function loadReviewQueue(signal: AbortSignal, limit = 20): Promise<ReviewQueue> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Invalid review limit');
  const response = await auth.fetch(`/api/vocabulary/reviews/due?limit=${limit}`, {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (!response.ok) throw new ApiError(response.status, 'Review queue unavailable');
  return parseReviewQueue(await response.json());
}
export async function submitReview(
  wordId: string,
  input: ReviewSubmission,
  signal: AbortSignal
): Promise<ReviewReceipt> {
  const response = await auth.fetch(`/api/vocabulary/reviews/${encodeURIComponent(wordId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    body: JSON.stringify({
      rating: input.rating,
      durationMs: input.durationMs,
      requestId: input.requestId,
      expectedRevision: input.expectedRevision,
    }),
  });
  if (!response.ok) throw new ApiError(response.status, 'Review was not confirmed');
  const result = (await response.json()) as ReviewReceipt;
  if (
    !snapshot(result.card) ||
    result.card.wordId !== wordId ||
    !intervals(result.nextIntervals) ||
    !nonnegative(result.pointsAwarded)
  )
    throw new Error('Invalid review receipt');
  notifyReviewsChanged();
  return result;
}
export function formatReviewInterval(seconds: number, en: boolean) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const number = (value: number) =>
    new Intl.NumberFormat(en ? 'en-GB' : 'vi-VN', { maximumFractionDigits: 1 }).format(value);
  if (seconds === 0) return en ? 'Now' : 'Ngay';
  if (seconds < 60) return `${number(Math.max(1, Math.round(seconds)))} ${en ? 'sec' : 'giây'}`;
  if (seconds < 3600) return `${number(seconds / 60)} ${en ? 'min' : 'phút'}`;
  if (seconds < 86400) return `${number(seconds / 3600)} ${en ? 'hr' : 'giờ'}`;
  return `${number(seconds / 86400)} ${en ? 'days' : 'ngày'}`;
}
