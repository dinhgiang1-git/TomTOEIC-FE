import { httpRequest } from './http-client';
import type { ApiPage } from './vocabulary-api';

export type DiagnosticAvailability = {
  ready: boolean;
  activeQuestions: number;
  requiredQuestions: number;
  estimatedMinutes: number;
  byPart: { part: number; questionCount: number }[];
  reasons: string[];
  scoringNotice: string;
};
export type DiagnosticGoal = { targetScore: number; targetDays: number; dailyMinutes: number };
export type QuestionOption = { key: string; text: string };
export type SafeQuestion = {
  id: string;
  part: number;
  skillTag: string;
  difficulty: number;
  prompt: string;
  passage?: string | null;
  audioUrl?: string | null;
  imageUrl?: string | null;
  options: QuestionOption[];
};
export type SavedAnswer = { questionId: string; selectedKey: string | null; durationMs?: number };
export type DiagnosticReviewItem = {
  questionId: string;
  part: number;
  prompt?: string | null;
  passage?: string | null;
  options?: QuestionOption[];
  selectedKey?: string | null;
  correctKey: string;
  isCorrect: boolean;
  explanationVi: string;
};
export type DiagnosticResult = {
  attemptId: string;
  status: 'COMPLETED';
  revision: number;
  estimatedListening: number;
  estimatedReading: number;
  estimatedTotal: number;
  scoreKind: string;
  officialScore: false;
  questionCount: number;
  answeredCount: number;
  correctCount: number;
  timedOut: boolean;
  parts: { part: number; questionCount: number; correctCount: number; accuracyPercent: number }[];
  weakSkills: {
    part: number;
    skillTag: string;
    questionCount: number;
    correctCount: number;
    accuracyPercent: number;
  }[];
  planId?: string | null;
  planActivated: boolean;
  review: DiagnosticReviewItem[];
};
export type DiagnosticAttempt = DiagnosticGoal & {
  id: string;
  status: 'IN_PROGRESS' | 'EXPIRED' | 'COMPLETED';
  revision: number;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  questions: SafeQuestion[];
  answers: SavedAnswer[];
  result?: DiagnosticResult | null;
};
export type AnswerMutation = {
  expectedRevision: number;
  requestId: string;
  answers: SavedAnswer[];
};
export type QuestionDraft = {
  sourceKey: string;
  part: number;
  skillTag: string;
  difficulty: number;
  prompt: string;
  passage?: string;
  audioUrl?: string;
  imageUrl?: string;
  options: QuestionOption[];
  correctKey: string;
  explanationVi: string;
  active: boolean;
  sourceUrl?: string;
  rightsNote?: string;
  mediaReviewed: boolean;
  expectedVersion?: number;
};
export type AdminQuestion = QuestionDraft & {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};
export type DailyTask = {
  id: string;
  taskDate: string;
  position: number;
  taskType: string;
  title: string;
  targetRef: string;
  estimatedMinutes: number;
  completedAt?: string | null;
};
export type StudyPlan = {
  id: string;
  diagnosticAttemptId: string;
  currentScore: number;
  targetScore: number;
  targetDays: number;
  dailyMinutes: number;
  weakSkills: unknown[];
  createdAt: string;
};
export type CurrentRoadmap = {
  plan: StudyPlan | null;
  tasks: DailyTask[];
  weeklyProgress: { fromDate: string; toDate: string; total: number; completed: number };
  contentReady: boolean;
  missingTaskTypes: string[];
};

export async function assessmentRequest<T>(
  path: string,
  signal: AbortSignal,
  method = 'GET',
  body?: object,
  publicRead = false
): Promise<T> {
  return httpRequest<T>(path, {
    authMode: publicRead ? 'public' : 'private',
    method,
    body,
    signal,
    timeoutMs: 20000,
    fallbackError: () => 'Assessment request unavailable',
  });
}
const base = '/api/assessment/diagnostic';
export const loadDiagnosticAvailability = (signal: AbortSignal) =>
  assessmentRequest<DiagnosticAvailability>(base + '/availability', signal, 'GET', undefined, true);
export const loadCurrentDiagnostic = (signal: AbortSignal) =>
  assessmentRequest<{ attempt: DiagnosticAttempt | null }>(base + '/current', signal);
export const loadDiagnostic = (id: string, signal: AbortSignal) =>
  assessmentRequest<DiagnosticAttempt>(`${base}/${encodeURIComponent(id)}`, signal);
export const startDiagnostic = (
  goal: DiagnosticGoal & { requestId: string },
  signal: AbortSignal
) => assessmentRequest<DiagnosticAttempt>(base + '/start', signal, 'POST', goal);
export const saveDiagnosticAnswers = (id: string, input: AnswerMutation, signal: AbortSignal) =>
  assessmentRequest<DiagnosticAttempt>(
    `${base}/${encodeURIComponent(id)}/answers`,
    signal,
    'PUT',
    input
  );
export const submitDiagnostic = (id: string, input: AnswerMutation, signal: AbortSignal) =>
  assessmentRequest<DiagnosticResult>(
    `${base}/${encodeURIComponent(id)}/submit`,
    signal,
    'POST',
    input
  );
export async function loadCurrentRoadmap(signal: AbortSignal) {
  const data = await assessmentRequest<CurrentRoadmap>('/api/roadmap/current', signal);
  // Older servers can still return retired review tasks during rollout.
  return {
    ...data,
    tasks: data.tasks.filter(
      task => task.taskType !== 'VOCAB_FSRS' && !/^\/on-tap(?:[/?#]|$)/.test(task.targetRef)
    ),
  };
}
export const completeRoadmapTask = (id: string, signal: AbortSignal) =>
  assessmentRequest<DailyTask>(
    `/api/roadmap/tasks/${encodeURIComponent(id)}/complete`,
    signal,
    'POST'
  );
export function adminQuestionsPath(page = 0, part?: number, q = '') {
  const query = new URLSearchParams({ page: String(page), size: '20' });
  if (part) query.set('part', String(part));
  if (q.trim()) query.set('q', q.trim());
  return '/api/admin/assessment/questions?' + query;
}
export const loadAdminQuestions = (signal: AbortSignal, page = 0, part?: number, q = '') =>
  assessmentRequest<ApiPage<AdminQuestion>>(adminQuestionsPath(page, part, q), signal);
export const loadAdminQuestion = (id: string, signal: AbortSignal) =>
  assessmentRequest<AdminQuestion>(
    '/api/admin/assessment/questions/' + encodeURIComponent(id),
    signal
  );
export const saveAdminQuestion = (draft: QuestionDraft, signal: AbortSignal, id?: string) =>
  assessmentRequest<AdminQuestion>(
    '/api/admin/assessment/questions' + (id ? '/' + encodeURIComponent(id) : ''),
    signal,
    id ? 'PUT' : 'POST',
    draft
  );
export const archiveAdminQuestion = (id: string, signal: AbortSignal) =>
  assessmentRequest<void>(
    '/api/admin/assessment/questions/' + encodeURIComponent(id),
    signal,
    'DELETE'
  );
export const importAdminQuestions = (questions: QuestionDraft[], signal: AbortSignal) =>
  assessmentRequest<{ inserted: number; updated: number; unchanged: number; total: number }>(
    '/api/admin/assessment/questions/import',
    signal,
    'POST',
    { questions }
  );
export function safeRoadmapHref(ref: string) {
  if (!ref.startsWith('/') || ref.startsWith('//') || ref.includes('\\')) return null;
  try {
    const url = new URL(ref, 'https://tomtoeic.invalid');
    if (
      url.origin !== 'https://tomtoeic.invalid' ||
      !['/tu-vung', '/ngu-phap', '/luyen-nghe', '/thi-thu'].some(
        prefix => url.pathname === prefix || url.pathname.startsWith(prefix + '/')
      )
    )
      return null;
    return url.pathname + url.search;
  } catch {
    return null;
  }
}
