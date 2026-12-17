import type { Word } from './content';

export type NotebookWord = Word & { id: string; folder: string };
export const sharedPrefix = '#bo-tu=';
export const sharedMaxWords = 12;
const sharedMaxLength = 12000;
const sharedFields = {
  term: 120,
  meaning: 250,
  ipa: 100,
  part: 70,
  example: 500,
  translation: 500,
} as const;

const partSymbols: Record<string, string> = {
  'danh từ': 'n',
  noun: 'n',
  'động từ': 'v',
  verb: 'v',
  'tính từ': 'adj',
  adjective: 'adj',
  'trạng từ': 'adv',
  adverb: 'adv',
  'đại từ': 'pron',
  pronoun: 'pron',
  'giới từ': 'prep',
  preposition: 'prep',
  'liên từ': 'conj',
  conjunction: 'conj',
  'thán từ': 'interj',
  interjection: 'interj',
  'cụm động từ': 'phr.v',
  'phrasal verb': 'phr.v',
};

export function formatPartOfSpeech(part: string): string {
  const normalized = part.trim().toLowerCase();
  return partSymbols[normalized] ?? part;
}

export function normalizeAnswer(value: string) {
  return value.normalize('NFKC').toLowerCase().replaceAll('’', "'").trim().replace(/\s+/g, ' ');
}

export function splitFillExample(
  word: Word
): { before: string; target: string; after: string } | null {
  if (!word.term || !word.example) return null;
  const escape = word.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?<![a-z0-9])(${escape})(?![a-z0-9])`, 'i');
  const found = pattern.exec(word.example);
  if (!found || found.index === undefined) return null;
  return {
    before: word.example.slice(0, found.index),
    target: found[1],
    after: word.example.slice(found.index + found[1].length),
  };
}

export function fillPrompt(word: Word) {
  const parts = splitFillExample(word);
  return parts ? `${parts.before}______${parts.after}` : null;
}

export function shareWords(words: Word[]) {
  const content = words.map(({ term, meaning, ipa, part, example, translation }) => ({
    term,
    meaning,
    ipa,
    part,
    example,
    translation,
  }));
  const hash = sharedPrefix + encodeURIComponent(JSON.stringify(content));
  return words.length > 0 && words.length <= sharedMaxWords && hash.length <= sharedMaxLength
    ? hash
    : null;
}

export function readSharedWords(hash: string): Word[] | null {
  if (!hash.startsWith(sharedPrefix) || hash.length > sharedMaxLength) return null;
  try {
    const data: unknown = JSON.parse(decodeURIComponent(hash.slice(sharedPrefix.length)));
    if (!Array.isArray(data) || data.length < 1 || data.length > sharedMaxWords) return null;
    if (
      !data.every(
        word =>
          word &&
          typeof word === 'object' &&
          Object.entries(sharedFields).every(
            ([key, max]) => typeof word[key] === 'string' && word[key].length <= max
          ) &&
          word.term.trim() &&
          word.meaning.trim()
      )
    )
      return null;
    return data.map(({ term, meaning, ipa, part, example, translation }) => ({
      term,
      meaning,
      ipa,
      part,
      example,
      translation,
    }));
  } catch {
    return null;
  }
}
