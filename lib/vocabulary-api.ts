'use client';

import { apiUrl, auth } from './auth';
import { notifyReviewsChanged } from './review-events';
import { notifyVocabularyProgressChanged } from './vocabulary-progress-events';
import type { Word } from './content';

export type ApiBook = { id: string; slug: string; title: string; level: string; collection: string; coverUrl?: string; premium: boolean; topicCount: number; wordCount: number };
export type ApiCollection = { id: string; code: string; title: string; books: ApiBook[] };
export type ApiUnit = { id: string; bookId: string; slug: string; title: string; coverUrl?: string; position: number; wordCount: number };
export type ApiWord = { id: string; term: string; meaning: string; part?: string; ipa?: string; example?: string; translation?: string; imageUrl?: string; additionalMeanings: NonNullable<Word['additionalMeanings']>; audio: NonNullable<Word['audio']> };
export type ApiPage<T> = { items: T[]; page: number; size: number; total: number };
export type WordState = { unitId: string; wordId: string; known: boolean; flagged: boolean; updatedAt: string };
export type BookProgress = { bookId:string; bookSlug:string; wordCount:number; knownCount:number; flaggedCount:number; topicCount:number; completedTopicCount:number };
export type UnitProgress = { unitId: string; wordCount: number; knownCount: number; flaggedCount: number };
export type ApiNotebook = { id: string; title: string; description?: string; wordCount: number };
export type WordInput = Pick<Word, 'term' | 'meaning' | 'ipa' | 'part' | 'example' | 'translation'>;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export async function vocabularyRequest<T>(path: string, options: { private?: boolean; signal?: AbortSignal; method?: string; body?: object } = {}): Promise<T> {
  const init: RequestInit = {
    method: options.method ?? 'GET', signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000), cache: 'no-store',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  };
  const url = `/api/vocabulary${path}`;
  const response = options.private ? await auth.fetch(url, init) : await fetch(`${apiUrl}${url}`, init);
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new ApiError(response.status, problem?.detail || `Không tải được dữ liệu (${response.status}).`);
  }
  const result = response.status === 204 ? undefined as T : await response.json() as T;
  if (options.private && options.method === 'PUT' && /^\/me\/units\/[^/]+\/words\/[^/]+\/state$/.test(path)) { notifyReviewsChanged(); notifyVocabularyProgressChanged(); }
  return result;
}

export function toWord(word: ApiWord): Word {
  return { ...word, part: word.part ?? '', ipa: word.ipa ?? '', example: word.example ?? '', translation: word.translation ?? '' };
}
export async function allWords(path: string, options: { private?: boolean; signal?: AbortSignal } = {}): Promise<Word[]> {
  const words: Word[] = [];
  for (let page = 0; ; page++) {
    const result = await vocabularyRequest<ApiPage<ApiWord>>(`${path}?page=${page}&size=200`, options);
    words.push(...result.items.map(toWord));
    if (words.length >= result.total || result.items.length === 0) return words;
  }
}
export const apiBookSlug = (route: string) => (route.startsWith('ielts-') || route.startsWith('toeic-') ? route : `toeic-${route}`).replace(/-c1-c2$/, '-c1');
export const bookRoute = (slug: string) => slug.replace(/^toeic-/, '').replace(/(^|-)c1$/, '$1c1-c2');
// Query-based unit links also work in the static export; newly imported units need no FE rebuild.
export const unitHref = (book: string, unit: string) => `/tu-vung/${bookRoute(book)}/?unit=${encodeURIComponent(unit)}`;
export const wordImage = (word: Word, cover: string) => word.imageUrl || (cover.startsWith('http') || cover.startsWith('/') ? cover : `/topics/${cover}.webp`);
