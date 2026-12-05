import type { Word } from './content';

export type NotebookWord = Word & { id: string; folder: string };
export const sharedPrefix = '#bo-tu=';
export const sharedMaxWords = 12;
const sharedMaxLength = 12000;
const sharedFields = { term: 120, meaning: 250, ipa: 100, part: 70, example: 500, translation: 500 } as const;

export function normalizeAnswer(value: string) {
  return value.normalize('NFKC').toLowerCase().replaceAll('’', "'").trim().replace(/\s+/g, ' ');
}

export function fillPrompt(word: Word) {
  if (!word.term || !word.example) return null;
  const escape = word.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?<![a-z0-9])${escape}(?![a-z0-9])`, 'i');
  return match.test(word.example) ? word.example.replace(match, '______') : null;
}

export function shareWords(words: Word[]) {
  const content = words.map(({ term, meaning, ipa, part, example, translation }) => ({ term, meaning, ipa, part, example, translation }));
  const hash = sharedPrefix + encodeURIComponent(JSON.stringify(content));
  return words.length > 0 && words.length <= sharedMaxWords && hash.length <= sharedMaxLength ? hash : null;
}

export function readSharedWords(hash: string): Word[] | null {
  if (!hash.startsWith(sharedPrefix) || hash.length > sharedMaxLength) return null;
  try {
    const data: unknown = JSON.parse(decodeURIComponent(hash.slice(sharedPrefix.length)));
    if (!Array.isArray(data) || data.length < 1 || data.length > sharedMaxWords) return null;
    if (!data.every(word => word && typeof word === 'object' && Object.entries(sharedFields).every(([key, max]) =>
      typeof word[key] === 'string' && word[key].length <= max) && word.term.trim() && word.meaning.trim())) return null;
    return data.map(({ term, meaning, ipa, part, example, translation }) => ({ term, meaning, ipa, part, example, translation }));
  } catch {
    return null;
  }
}
