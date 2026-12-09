import { assessmentRequest } from './assessment-api';
export type WritingTaskType = 'PHOTO_SENTENCE' | 'EMAIL_REPLY' | 'OPINION';
export type WritingCriterion = { key: string; label: string; weight: number; description: string };
export type WritingPromptSummary = { id: string; slug: string; title: string; taskType: WritingTaskType; timeLimitSeconds: number; minWords: number; maxWords: number; version: number };
export type WritingPrompt = WritingPromptSummary & { instructions: string; imageUrl?: string | null; rubric: WritingCriterion[] };
export type WritingJob = { id: string; status: 'WAITING_PROVIDER'; locale: 'vi' | 'en'; createdAt: string; result: null; reason: 'PROVIDER_NOT_CONFIGURED' };
export type WritingAttempt = { id: string; status: 'DRAFT' | 'EXPIRED' | 'SUBMITTED'; revision: number; startedAt: string; expiresAt: string; serverNow: string; prompt: WritingPrompt; text: string; job: WritingJob | null };
export type WritingMutation = { expectedRevision: number; requestId: string; text: string };
export type WritingSubmission = WritingMutation & { locale: 'vi' | 'en' };
export type WritingPromptDraft = { slug: string; title: string; taskType: WritingTaskType; instructions: string; imageUrl?: string; minWords: number; maxWords: number; timeLimitSeconds: number; rubric: WritingCriterion[]; published: boolean; sourceUrl?: string; rightsNote?: string; expectedVersion?: number };
export type AdminWritingPrompt = WritingPromptDraft & { id: string; version: number; contentVersion: string; createdAt: string; updatedAt: string };
export const loadWritingCatalog = (signal: AbortSignal) => assessmentRequest<{ items: WritingPromptSummary[]; gradingAvailable: false }>('/api/writing', signal);
export const loadWritingHistory = (signal: AbortSignal) => assessmentRequest<{ items: WritingAttempt[] }>('/api/writing/history', signal);
export const loadCurrentWriting = (slug: string, signal: AbortSignal) => assessmentRequest<{ attempt: WritingAttempt | null }>('/api/writing/current?slug=' + encodeURIComponent(slug), signal);
export const startWriting = (slug: string, requestId: string, signal: AbortSignal) => assessmentRequest<WritingAttempt>('/api/writing/' + encodeURIComponent(slug) + '/attempts', signal, 'POST', { requestId });
export const loadWritingAttempt = (id: string, signal: AbortSignal) => assessmentRequest<WritingAttempt>('/api/writing/attempts/' + encodeURIComponent(id), signal);
export const saveWriting = (id: string, input: WritingMutation, signal: AbortSignal) => assessmentRequest<WritingAttempt>('/api/writing/attempts/' + encodeURIComponent(id), signal, 'PUT', input);
export const submitWriting = (id: string, input: WritingSubmission, signal: AbortSignal) => assessmentRequest<WritingAttempt>('/api/writing/attempts/' + encodeURIComponent(id) + '/submit', signal, 'POST', input);
export const loadWritingJob = (id: string, signal: AbortSignal) => assessmentRequest<WritingJob>('/api/writing/jobs/' + encodeURIComponent(id), signal);
export const loadAdminWriting = (signal: AbortSignal) => assessmentRequest<{ items: AdminWritingPrompt[] }>('/api/admin/writing/prompts', signal);
export const saveAdminWriting = (draft: WritingPromptDraft, signal: AbortSignal, id?: string) => assessmentRequest<AdminWritingPrompt>('/api/admin/writing/prompts' + (id ? '/' + encodeURIComponent(id) : ''), signal, id ? 'PUT' : 'POST', draft);
export const importAdminWriting = (draft: WritingPromptDraft, signal: AbortSignal) => assessmentRequest<{ outcome: string; prompt: AdminWritingPrompt }>('/api/admin/writing/prompts/import', signal, 'POST', draft);
export const archiveAdminWriting = (id: string, signal: AbortSignal) => assessmentRequest<void>('/api/admin/writing/prompts/' + encodeURIComponent(id), signal, 'DELETE');
export function writingTypeLabel(type: WritingTaskType, en: boolean) {
  return type === 'PHOTO_SENTENCE' ? en ? 'Sentence from a photo' : 'Viết câu theo ảnh' : type === 'EMAIL_REPLY' ? en ? 'Email reply' : 'Trả lời email' : en ? 'Opinion essay' : 'Nêu quan điểm';
}
