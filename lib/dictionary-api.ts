'use client';
import { dictionaryDirection } from './dictionary-selection';
import { httpRequest } from './http-client';
import type { ApiNotebook } from './vocabulary-api';
import type { WordAudio, Word } from './content';
export type DictionaryEntry = {
  id: string;
  wordId?: string;
  source: 'tomtoeic' | 'dict';
  term: string;
  ipaUs?: string;
  ipaUk?: string;
  partOfSpeech?: string;
  meaningVi: string;
  additionalMeanings: NonNullable<Word['additionalMeanings']>;
  exampleEn?: string;
  exampleVi?: string;
  audio: WordAudio[];
  cefrLevel?: string;
  collection?: string;
  inNotebook?: boolean;
  known?: boolean;
  sourceName?: string;
  sourceUrl?: string;
  license?: string;
};
export type DictionaryLookup = {
  query: string;
  lemma?: string;
  direction: string;
  matches: DictionaryEntry[];
};
export type DictionaryTranslation = {
  translation?: string;
  contextNote?: string;
  keywords: { term: string; ipa?: string; meaningVi: string; wordId?: string }[];
  source: 'dictionary' | 'cache' | 'ai' | 'unavailable';
  reason?: string;
};
export type DictionarySaveInput = {
  source: 'tomtoeic' | 'dict';
  entryId: string;
  notebookId: string;
  requestId: string;
};
export type DictionarySaveReceipt = {
  wordId: string;
  notebookId: string;
  reviewQueued: true;
  inNotebook: true;
};
export async function dictionaryRequest<T>(
  path: string,
  options: { account?: boolean; method?: string; body?: object; signal?: AbortSignal } = {}
): Promise<T> {
  return httpRequest<T>('/api/dictionary' + path, {
    authMode: options.account ? 'private' : 'public',
    method: options.method,
    body: options.body,
    signal: options.signal,
    timeoutMs: 20000,
    credentials: 'include',
    fallbackError: () => 'Dictionary request failed',
  });
}
export async function lookupDictionary(
  q: string,
  dir = 'auto',
  account = false,
  signal?: AbortSignal
) {
  if (
    !q.trim() ||
    q.trim().length > 160 ||
    (q.trim().length < 2 &&
      (dir === 'vi_to_en' || (dir === 'auto' && dictionaryDirection(q) === 'vi_to_en')))
  )
    throw Error('Invalid lookup length');
  const value = await dictionaryRequest<DictionaryLookup>(
    '/lookup?' + new URLSearchParams({ q: q.trim().slice(0, 160), dir, limit: '8' }),
    { account, signal }
  );
  if (
    !value ||
    !Array.isArray(value.matches) ||
    value.matches.some(
      e =>
        !e ||
        typeof e.id !== 'string' ||
        typeof e.term !== 'string' ||
        typeof e.meaningVi !== 'string' ||
        !['tomtoeic', 'dict'].includes(e.source)
    )
  )
    throw Error('Invalid lookup response');
  return value;
}
export async function translateDictionary(
  text: string,
  direction: 'en_to_vi' | 'vi_to_en',
  contextSentence: string | undefined,
  account: boolean,
  signal: AbortSignal
) {
  if (!text.trim() || text.length > 500 || (contextSentence?.length ?? 0) > 500)
    throw Error('Invalid translation length');
  const value = await dictionaryRequest<DictionaryTranslation>('/translate', {
    account,
    method: 'POST',
    body: { text, direction, ...(contextSentence ? { contextSentence } : {}) },
    signal,
  });
  if (
    !value ||
    !['dictionary', 'cache', 'ai', 'unavailable'].includes(value.source) ||
    !Array.isArray(value.keywords) ||
    (value.source !== 'unavailable' && typeof value.translation !== 'string')
  )
    throw Error('Invalid translation response');
  return value;
}
export async function saveDictionaryEntry(input: DictionarySaveInput, signal: AbortSignal) {
  const receipt = await dictionaryRequest<DictionarySaveReceipt>('/save', {
    account: true,
    method: 'POST',
    body: input,
    signal,
  });
  if (
    !receipt ||
    receipt.notebookId !== input.notebookId ||
    typeof receipt.wordId !== 'string' ||
    !receipt.wordId ||
    receipt.inNotebook !== true ||
    receipt.reviewQueued !== true
  )
    throw Error('Save not confirmed');
  return receipt;
}
export const dictionaryNotebookKey = (owner: string) => 'tomtoeic:dictionary:notebook:' + owner;
export function safeNotebookId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9A-HJKMNP-TV-Z]{26}$/.test(value);
}
export function defaultDictionaryNotebook(notebooks: ApiNotebook[]) {
  return notebooks.find(n => n.title === 'Từ vừa tra');
}
