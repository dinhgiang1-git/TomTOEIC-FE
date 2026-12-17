import { ApiError, httpRequest } from './http-client';
import type { ApiPage } from './vocabulary-api';
import type { WordAudio } from './content';
import type { GrammarPattern } from './grammar-patterns';
import type { GrammarLearningContent, GrammarExample } from './grammar-learning';

export type GrammarBookDto = {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  level: string;
  description?: string;
  position: number;
  coverUrl?: string;
  premium: boolean;
  freeLessonSlug?: string;
  sourceLessonCount: number;
  lessonCount: number;
  patternCount: number;
  detailedPatternCount: number;
  progressLessons?: { id: string; patternCount: number }[];
};
export type GrammarLessonDto = {
  id: string;
  bookId: string;
  slug: string;
  titleVi?: string;
  titleEn?: string;
  topicVi?: string;
  available: boolean;
  position: number;
  sourcePatternCount: number;
  patternCount: number;
  detailedPatternCount: number;
};
export type GrammarExampleDto = {
  id: string;
  patternId: string;
  position: number;
  exampleEn: string;
  exampleVi: string;
  audioUrl?: string;
  audioUrlFemale?: string;
};
export type GrammarPatternDto = {
  id: string;
  lessonId: string;
  slug: string;
  position: number;
  structure: string;
  shortMeaning?: string;
  definition?: string;
  scope?: string;
  note?: string;
  detailsLoaded: boolean;
  exampleCount: number;
  exerciseCount: number;
  firstExample?: GrammarExampleDto;
};
export type GrammarExerciseDto = {
  id: string;
  patternId: string;
  direction: 'en_to_vi' | 'vi_to_en';
  position: number;
  sentenceEn: string;
  sentenceVi: string;
  hint?: string;
};
export const grammarBookPath = (book: string) => `/books/${encodeURIComponent(book)}`;
export const grammarLessonPath = (book: string, lesson: string) =>
  `${grammarBookPath(book)}/lessons/${encodeURIComponent(lesson)}`;
export const grammarPatternPath = (book: string, lesson: string, pattern: string) =>
  `${grammarLessonPath(book, lesson)}/patterns/${encodeURIComponent(pattern)}`;
export const grammarProgressId = (book: string, lessonId: string) => `${book}:${lessonId}`;

export async function grammarRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  return httpRequest<T>(`/api/grammar${path}`, {
    authMode: 'learning',
    signal,
    timeoutMs: 20000,
    fallbackError: status => `Không tải được ngữ pháp (${status}).`,
  });
}
export async function allGrammarExercises(path: string, signal?: AbortSignal) {
  const items: GrammarExerciseDto[] = [];
  for (let page = 0; ; page++) {
    const result = await grammarRequest<ApiPage<GrammarExerciseDto>>(
      `${path}/exercises?page=${page}&size=200`,
      signal
    );
    items.push(...result.items);
    if (items.length >= result.total || !result.items.length) return items;
  }
}
function exampleAudio(item: GrammarExampleDto): WordAudio[] {
  return [
    ...(item.audioUrl
      ? [
          {
            id: `${item.id}:default`,
            kind: 'EXAMPLE',
            locale: '',
            gender: 'UNKNOWN',
            url: item.audioUrl,
          },
        ]
      : []),
    ...(item.audioUrlFemale
      ? [
          {
            id: `${item.id}:female`,
            kind: 'EXAMPLE',
            locale: '',
            gender: 'FEMALE',
            url: item.audioUrlFemale,
          },
        ]
      : []),
  ];
}
export function toGrammarPattern(
  item: GrammarPatternDto,
  book: string,
  lesson: string
): GrammarPattern {
  return {
    shortMeaning: item.shortMeaning,
    exampleCount: item.exampleCount,
    exerciseCount: item.exerciseCount,
    detailsLoaded: item.detailsLoaded,
    formula: item.structure,
    explanation: item.definition ?? '',
    example: item.firstExample?.exampleEn ?? '',
    translation: item.firstExample?.exampleVi ?? '',
    apiPath: grammarPatternPath(book, lesson, item.slug),
    apiId: item.id,
  };
}
export async function loadGrammarLearning(
  path: string,
  signal?: AbortSignal
): Promise<GrammarLearningContent> {
  const [pattern, examples, exercises] = await Promise.all([
    grammarRequest<GrammarPatternDto>(path, signal),
    grammarRequest<GrammarExampleDto[]>(`${path}/examples`, signal),
    allGrammarExercises(path, signal),
  ]);
  const pair = (item: GrammarExerciseDto): GrammarExample => ({
    exerciseId: item.id,
    english: item.sentenceEn,
    vietnamese: item.sentenceVi,
    hint: item.hint,
  });
  return {
    title: pattern.structure,
    goal: pattern.shortMeaning ?? '',
    takeaway: pattern.structure,
    exampleKeys: examples.map(item => item.id),
    exerciseCount: pattern.exerciseCount,
    explanation: pattern.definition ?? '',
    usage: pattern.scope,
    tip: pattern.note,
    detailsLoaded: pattern.detailsLoaded,
    examples: examples.map(item => ({
      english: item.exampleEn,
      vietnamese: item.exampleVi,
      audio: exampleAudio(item),
    })),
    exercises: [],
    exercisesByDirection: {
      'en-vi': exercises.filter(item => item.direction === 'en_to_vi').map(pair),
      'vi-en': exercises.filter(item => item.direction === 'vi_to_en').map(pair),
    },
  };
}

export type GrammarGrade = {
  verdict: 'correct' | 'partial' | 'incorrect' | 'unavailable';
  feedback: string;
  referenceTranslation: string;
  source: 'exact' | 'ai' | 'unavailable';
};

export async function gradeGrammarTranslation(
  exerciseId: string,
  answer: string,
  language: 'vi' | 'en',
  signal: AbortSignal,
  signedIn = false,
  durationMs?: number
): Promise<GrammarGrade> {
  const path = '/api/grammar/exercises/' + encodeURIComponent(exerciseId) + '/grade';
  const result = await httpRequest<GrammarGrade>(path, {
    authMode: signedIn ? 'private' : 'public',
    method: 'POST',
    body: { answer, language, durationMs },
    signal,
    timeoutMs: 25000,
    fallbackError: () => 'Chưa chấm được bản dịch.',
  });
  if (
    !['correct', 'partial', 'incorrect', 'unavailable'].includes(result.verdict) ||
    !['exact', 'ai', 'unavailable'].includes(result.source) ||
    typeof result.feedback !== 'string' ||
    typeof result.referenceTranslation !== 'string'
  ) {
    throw new Error('Invalid translation feedback');
  }
  return result;
}
