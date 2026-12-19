import { assessmentRequest } from './assessment-api';
import type { SessionAnswer, SessionMutation } from './answer-session';

export type ExamType = 'MINI_TEST' | 'FULL_TEST' | 'PART_DRILL';
export type ExamSummary = {
  id: string;
  slug: string;
  title: string;
  testType: ExamType;
  durationMinutes: number;
  isPremium: boolean;
  locked: boolean;
  contentVersion: string;
  questionCount: number;
  parts: number[];
  bestEstimatedTotal: number | null;
  attemptCount?: number;
  latestAttempt?: {
    id: string;
    status: 'IN_PROGRESS' | 'EXPIRED' | 'SUBMITTED';
    contentVersion: string;
    contentChanged: boolean;
    startedAt: string;
    expiresAt: string;
  } | null;
};
export type ExamQuestion = {
  id: string;
  questionNumber: number;
  skillTag: string;
  prompt: string;
  options: { key: string; text: string }[];
};
export type ExamGroup = {
  id: string;
  part: number;
  position: number;
  instructions?: string | null;
  passage?: string | null;
  audioUrl?: string | null;
  imageUrl?: string | null;
  questions: ExamQuestion[];
};
export type ExamReviewGroup = Omit<ExamGroup, 'questions'> & {
  transcript?: string | null;
  questions: (ExamQuestion & { correctKey: string; explanationVi: string })[];
};
export type ExamResult = {
  attemptId: string;
  status: 'SUBMITTED';
  revision: number;
  testSlug: string;
  testTitle: string;
  questionCount: number;
  answeredCount: number;
  correctCount: number;
  listeningCorrect: number;
  readingCorrect: number;
  listeningQuestionCount: number;
  readingQuestionCount: number;
  estimatedListening: number | null;
  estimatedReading: number | null;
  estimatedTotal: number | null;
  scoreKind: string;
  officialScore: false;
  timedOut: boolean;
  pointsAwarded: number;
  parts: { part: number; questionCount: number; correctCount: number; accuracyPercent: number }[];
  skills: {
    skillTag: string;
    questionCount: number;
    correctCount: number;
    accuracyPercent: number;
  }[];
  groups: ExamReviewGroup[];
  review: {
    questionId: string;
    selectedKey?: string | null;
    flagged: boolean;
    isCorrect: boolean;
    correctKey: string;
    explanationVi: string;
  }[];
};
export type ExamAttempt = {
  id: string;
  testSlug: string;
  testTitle: string;
  testType: ExamType;
  contentVersion: string;
  status: 'IN_PROGRESS' | 'EXPIRED' | 'SUBMITTED';
  revision: number;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  groups: ExamGroup[];
  answers: SessionAnswer[];
  result?: ExamResult | null;
};
export type FlatExamAttempt = ExamAttempt & {
  questions: (ExamQuestion & { part: number; groupId: string })[];
};
export type ExamHistory = {
  id: string;
  testSlug: string;
  testTitle: string;
  status: string;
  startedAt: string;
  submittedAt?: string | null;
  estimatedTotal?: number | null;
  scoreKind: string;
};
export type ExamQuestionDraft = {
  questionNumber: number;
  skillTag: string;
  prompt: string;
  options: { key: string; text: string }[];
  correctKey: string;
  explanationVi: string;
};
export type ExamGroupDraft = {
  sourceKey: string;
  part: number;
  position: number;
  instructions?: string;
  passage?: string;
  audioUrl?: string;
  imageUrl?: string;
  transcript?: string;
  questions: ExamQuestionDraft[];
};
export type ExamDraft = {
  slug: string;
  title: string;
  testType: ExamType;
  durationMinutes: number;
  isPremium: boolean;
  published: boolean;
  sourceUrl?: string;
  rightsNote?: string;
  mediaReviewed: boolean;
  groups: ExamGroupDraft[];
  expectedVersion?: number;
};
export type AdminExam = ExamDraft & {
  id: string;
  version: number;
  contentVersion: string;
  createdAt: string;
  updatedAt: string;
};
export const loadExamCatalog = (signal: AbortSignal) =>
  assessmentRequest<{ items: ExamSummary[] }>('/api/exams', signal);
export const loadExamHistory = (signal: AbortSignal) =>
  assessmentRequest<{ items: ExamHistory[] }>('/api/exams/history', signal);
export const loadCurrentExam = (slug: string, signal: AbortSignal) =>
  assessmentRequest<{ attempt: ExamAttempt | null }>(
    '/api/exams/current?slug=' + encodeURIComponent(slug),
    signal
  );
export type ExamAttemptMode = 'parts' | 'full' | 'listening' | 'reading';
export type ExamStartOptions = {
  parts?: number[];
  durationMinutes?: number;
  mode?: ExamAttemptMode;
  newAttempt?: boolean;
};
export type ExamSetup = {
  slug: string;
  title: string;
  durationMinutes: number;
  questionCount: number;
  locked: boolean;
  totalAttemptCount: number;
  parts: { part: number; questionCount: number }[];
  currentAttempt: { id: string; answeredCount: number; questionCount: number } | null;
};
export const loadExamSetup = (slug: string, signal: AbortSignal) =>
  assessmentRequest<ExamSetup>('/api/exams/' + encodeURIComponent(slug) + '/setup', signal);
export const startExam = (
  slug: string,
  requestId: string,
  signal: AbortSignal,
  options: ExamStartOptions = {}
) =>
  assessmentRequest<ExamAttempt>(
    `/api/exams/${encodeURIComponent(slug)}/attempts`,
    signal,
    'POST',
    { requestId, ...options }
  );
export const loadExamAttempt = (id: string, signal: AbortSignal) =>
  assessmentRequest<ExamAttempt>(`/api/exams/attempts/${encodeURIComponent(id)}`, signal);
export const saveExamAnswers = (id: string, input: SessionMutation, signal: AbortSignal) =>
  assessmentRequest<ExamAttempt>(
    `/api/exams/attempts/${encodeURIComponent(id)}/answers`,
    signal,
    'PUT',
    input
  );
export const submitExam = (id: string, input: SessionMutation, signal: AbortSignal) =>
  assessmentRequest<ExamResult>(
    `/api/exams/attempts/${encodeURIComponent(id)}/submit`,
    signal,
    'POST',
    input
  );
export const loadExamReview = (id: string, incorrectOnly: boolean, signal: AbortSignal) =>
  assessmentRequest<ExamResult>(
    `/api/exams/attempts/${encodeURIComponent(id)}/review?incorrectOnly=${incorrectOnly}`,
    signal
  );
export const loadAdminExams = (signal: AbortSignal) =>
  assessmentRequest<{ items: AdminExam[] }>('/api/admin/exams', signal);
export const loadAdminExam = (id: string, signal: AbortSignal) =>
  assessmentRequest<AdminExam>('/api/admin/exams/' + encodeURIComponent(id), signal);
export const saveAdminExam = (draft: ExamDraft, signal: AbortSignal, id?: string) =>
  assessmentRequest<AdminExam>(
    '/api/admin/exams' + (id ? '/' + encodeURIComponent(id) : ''),
    signal,
    id ? 'PUT' : 'POST',
    draft
  );
export const archiveAdminExam = (id: string, signal: AbortSignal) =>
  assessmentRequest<void>('/api/admin/exams/' + encodeURIComponent(id), signal, 'DELETE');
export const importAdminExam = (draft: ExamDraft, signal: AbortSignal) =>
  assessmentRequest<{ outcome: string; exam: AdminExam }>(
    '/api/admin/exams/import',
    signal,
    'POST',
    draft
  );
export function flattenExamAttempt(value: ExamAttempt): FlatExamAttempt {
  return {
    ...value,
    questions: value.groups
      .flatMap(group =>
        group.questions.map(question => ({ ...question, part: group.part, groupId: group.id }))
      )
      .sort((a, b) => a.questionNumber - b.questionNumber),
  };
}
export const examTypeLabel = (type: ExamType, en: boolean) =>
  type === 'FULL_TEST'
    ? en
      ? 'Full practice test'
      : 'Đề đầy đủ'
    : type === 'PART_DRILL'
      ? en
        ? 'Part practice'
        : 'Luyện từng Part'
      : en
        ? 'Mini test'
        : 'Bài kiểm tra ngắn';
export const examEstimatedScore = (score: number | null | undefined) =>
  score == null ? '—' : String(score);
