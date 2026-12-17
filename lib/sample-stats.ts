import { assessmentRequest } from './assessment-api';

type Start = { paper: number; start: number };
export function sampleTotals(starts: Start[], signal: AbortSignal) {
  const method = starts.length ? 'POST' : 'GET';
  return assessmentRequest<Record<string, number>>(
    '/api/exams/sample-stats',
    signal,
    method,
    starts.length ? starts : undefined
  );
}
