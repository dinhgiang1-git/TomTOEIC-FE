import { auth } from './auth';

export type LearningDomain =
  'VOCABULARY' | 'GRAMMAR' | 'LISTENING' | 'DIAGNOSTIC' | 'EXAM' | 'SPEAKING' | 'WRITING';
export type Accuracy = {
  gradedCount: number;
  correctCount: number;
  accuracyPercent?: number | null;
};
export type DomainSummary = Accuracy & {
  domain: LearningDomain;
  eventCount: number;
  trackedDurationMs: number;
  timedEventCount: number;
};
export type WeakSkill = Accuracy & { domain: LearningDomain; skillTag: string };
export type LearningSummary = Accuracy & {
  days: number;
  timezone: string;
  fromDate: string;
  toDate: string;
  asOf: string;
  eventCount: number;
  trackedDurationMs: number;
  timedEventCount: number;
  studyMinutes: number;
  durationCoveragePercent: number;
  minimumSkillAttempts: number;
  domains: DomainSummary[];
  weakSkills: WeakSkill[];
};
const domains = ['VOCABULARY', 'GRAMMAR', 'LISTENING', 'DIAGNOSTIC', 'EXAM', 'SPEAKING', 'WRITING'];
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object');
const count = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
function accuracy(value: Record<string, unknown>) {
  return (
    count(value.gradedCount) &&
    count(value.correctCount) &&
    value.correctCount <= value.gradedCount &&
    (value.accuracyPercent == null ||
      (count(value.accuracyPercent) && value.accuracyPercent <= 100)) &&
    (value.gradedCount === 0 || value.accuracyPercent != null)
  );
}
export function parseLearningSummary(value: unknown): LearningSummary {
  if (
    !record(value) ||
    !accuracy(value) ||
    ![
      'days',
      'eventCount',
      'trackedDurationMs',
      'timedEventCount',
      'studyMinutes',
      'durationCoveragePercent',
      'minimumSkillAttempts',
    ].every(key => count(value[key])) ||
    !['timezone', 'fromDate', 'toDate', 'asOf'].every(key => typeof value[key] === 'string') ||
    !Array.isArray(value.domains) ||
    !Array.isArray(value.weakSkills) ||
    !value.domains.every(
      item =>
        record(item) &&
        domains.includes(String(item.domain)) &&
        accuracy(item) &&
        ['eventCount', 'trackedDurationMs', 'timedEventCount'].every(key => count(item[key]))
    ) ||
    !value.weakSkills.every(
      item =>
        record(item) &&
        domains.includes(String(item.domain)) &&
        accuracy(item) &&
        typeof item.skillTag === 'string'
    )
  ) {
    throw new Error('Invalid learning summary');
  }
  return value as LearningSummary;
}
export async function loadLearningSummary(
  days: number,
  signal: AbortSignal
): Promise<LearningSummary> {
  if (!Number.isInteger(days) || days < 1 || days > 365) throw new Error('Invalid summary period');
  const response = await auth.fetch(`/api/analytics/me/summary?days=${days}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Learning summary unavailable');
  return parseLearningSummary(await response.json());
}
