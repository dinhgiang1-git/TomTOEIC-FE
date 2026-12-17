'use client';

import { apiUrl, auth } from './auth';
import { ApiError } from './vocabulary-api';

export type SpeakingTaskType =
  | 'READ_ALOUD'
  | 'DESCRIBE_PICTURE'
  | 'RESPOND_QUESTIONS'
  | 'EXPRESS_OPINION';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type GradingMode = 'ai' | 'heuristic';

export type SpeakingPromptSummary = {
  id: string;
  slug: string;
  taskType: SpeakingTaskType;
  title: string;
  titleVi: string;
  promptText: string;
  promptTextVi: string;
  prepSeconds: number;
  speakSeconds: number;
  difficulty: string;
  imageUrl?: string;
  keyVocabulary: string[];
  tipVi: string;
};

export type SpeakingPromptDetail = SpeakingPromptSummary & {
  sampleAnswer: string;
  aiAvailable: boolean;
};

export type SpeakingPromptListResponse = {
  aiAvailable: boolean;
  items: SpeakingPromptSummary[];
};

export type SpeakingAttempt = {
  id: string;
  promptId: string;
  promptSlug: string;
  promptTitle: string;
  promptTitleVi: string;
  taskType: SpeakingTaskType;
  transcript: string;
  durationSeconds: number;
  wordsPerMinute: number;
  pronunciationScore: number;
  grammarScore: number;
  vocabularyScore: number;
  coherenceScore: number;
  overallScore: number;
  cefrLevel: CefrLevel;
  feedbackVi: string;
  strengthsVi: string[];
  improvementsVi: string[];
  improvedSample: string;
  gradingMode: GradingMode;
  createdAt: string;
};

export type SpeakingHistoryResponse = {
  items: SpeakingAttempt[];
  summary: {
    totalAttempts: number;
    averageOverallScore: number;
    bestOverallScore: number;
  };
};

async function speakingRequest<T>(
  path: string,
  options: { private?: boolean; method?: string; body?: object; signal?: AbortSignal } = {},
): Promise<T> {
  const signal = options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(30000)])
    : AbortSignal.timeout(30000);
  const init: RequestInit = {
    method: options.method ?? 'GET',
    cache: 'no-store',
    signal,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  };
  const response = options.private ? await auth.fetch(path, init) : await auth.learning(path, init);
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const detail = typeof problem?.detail === 'string' ? problem.detail : `Không thể xử lý yêu cầu luyện nói (${response.status}).`;
    throw new ApiError(response.status, detail);
  }
  return response.status === 204 ? (undefined as T) : (await response.json() as T);
}

export function loadSpeakingPrompts(
  taskType?: SpeakingTaskType | 'ALL',
  signal?: AbortSignal,
): Promise<SpeakingPromptListResponse> {
  const query = taskType && taskType !== 'ALL' ? `?taskType=${encodeURIComponent(taskType)}` : '';
  return speakingRequest<SpeakingPromptListResponse>(`/api/speaking/prompts${query}`, {
    private: false,
    signal,
  });
}

export function loadSpeakingPromptDetail(slug: string, signal?: AbortSignal): Promise<SpeakingPromptDetail> {
  return speakingRequest<SpeakingPromptDetail>(`/api/speaking/prompts/${encodeURIComponent(slug)}`, {
    private: false,
    signal,
  });
}

export function submitSpeakingAttempt(
  slug: string,
  input: { transcript: string; durationSeconds: number; useAi?: boolean; requestId?: string },
  signal?: AbortSignal,
): Promise<SpeakingAttempt> {
  return speakingRequest<SpeakingAttempt>(`/api/speaking/prompts/${encodeURIComponent(slug)}/attempts`, {
    private: true,
    method: 'POST',
    body: input,
    signal,
  });
}

export function loadSpeakingHistory(
  options: { slug?: string; limit?: number; signal?: AbortSignal } = {},
): Promise<SpeakingHistoryResponse> {
  const params = new URLSearchParams();
  if (options.slug) params.set('slug', options.slug);
  if (options.limit) params.set('limit', String(options.limit));
  const query = params.toString();
  return speakingRequest<SpeakingHistoryResponse>(`/api/speaking/attempts/me${query ? `?${query}` : ''}`, {
    private: true,
    signal: options.signal,
  });
}

export function speakingTaskLabel(taskType: SpeakingTaskType, en: boolean): string {
  switch (taskType) {
    case 'READ_ALOUD':
      return en ? 'Read aloud' : 'Đọc to văn bản';
    case 'DESCRIBE_PICTURE':
      return en ? 'Describe a picture' : 'Miêu tả tranh';
    case 'RESPOND_QUESTIONS':
      return en ? 'Respond to questions' : 'Trả lời câu hỏi';
    case 'EXPRESS_OPINION':
      return en ? 'Express an opinion' : 'Trình bày quan điểm';
  }
}

export function speakingDifficultyLabel(difficulty: string, en: boolean): string {
  const upper = difficulty.toUpperCase();
  if (upper === 'BEGINNER' || upper === 'EASY') return en ? 'Beginner' : 'Cơ bản';
  if (upper === 'INTERMEDIATE' || upper === 'MEDIUM') return en ? 'Intermediate' : 'Trung cấp';
  if (upper === 'ADVANCED' || upper === 'HARD') return en ? 'Advanced' : 'Nâng cao';
  return difficulty;
}

export function countTranscriptWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}
