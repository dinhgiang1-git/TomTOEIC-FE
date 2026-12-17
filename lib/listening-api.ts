'use client';

import { apiUrl, auth } from './auth';
import { ApiError, type ApiPage } from './vocabulary-api';
export type ListeningMode = 'listen' | 'dictation' | 'shadow';
export type ListeningChannel = { id: string; code: string; title: string; lessonCount: number };
export type ListeningLesson = {
  id: string;
  slug: string;
  title: string;
  channel: string;
  level: string;
  bookSlug: string;
  segmentCount: number;
  media: { kind: 'audio_sentence' };
  capabilities: {
    timedTranscript: boolean;
    dictation: boolean;
    shadowing: boolean;
    recordingUpload: boolean;
  };
  contentVersion: string;
};
export type ListeningSegment = {
  id: string;
  position: number;
  audio: { id: string; url: string; gender: string; locale: string }[];
};
export type ListeningDetail = ListeningLesson & { segments: ListeningSegment[] };
export type ListeningReference = {
  contentVersion: string;
  referenceText: string;
  translation: string;
};
export type ListeningCheck = ListeningReference & {
  correct: boolean;
  tokens: {
    operation: 'equal' | 'replace' | 'insert' | 'delete';
    expected?: string;
    actual?: string;
  }[];
};
export type ListeningProgress = {
  lessonId: string;
  contentVersion: string;
  revision: number;
  segmentId: string;
  mode: ListeningMode;
  completed: boolean;
  contentChanged: boolean;
  updatedAt?: string;
};
export type ListeningPage = ApiPage<ListeningLesson>;
export async function listeningRequest<T>(
  path: string,
  options: { private?: boolean; signal?: AbortSignal; method?: string; body?: object } = {}
): Promise<T> {
  const init: RequestInit = {
    method: options.method ?? 'GET',
    cache: 'no-store',
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  };
  const response = options.private
    ? await auth.fetch(`/api/listening${path}`, init)
    : await auth.learning(`/api/listening${path}`, init);
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      problem?.detail || `Không tải được bài nghe (${response.status}).`
    );
  }
  return response.json() as Promise<T>;
}
export const listeningLessonPath = (id: string) => `/lessons/${encodeURIComponent(id)}`;
export const listeningHref = (id: string) => `/luyen-nghe/?lesson=${encodeURIComponent(id)}`;
