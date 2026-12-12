import type { Answers } from './content';

export type Lesson = {
  quizSeed?: string;
  knownWords?: Record<string, boolean>;
  stage: 'cards' | 'quiz' | 'result';
  card: number;
  question: number;
  answers: Answers;
  completed?: Answers;
  completedAt?: number;
};

type Entry<T> = { updatedAt: number; value: T };
export type Progress = {
  lessons: Record<string, Entry<Lesson>>;
  flags: Record<string, Entry<boolean>>;
};

export const emptyProgress: Progress = { lessons: {}, flags: {} };
export const firstLesson: Lesson = { stage: 'cards', card: 0, question: 0, answers: {} };
export const progressKey = 'so-tay-anh-ngu/progress/v1';

function mergeEntries<T>(base: Record<string, Entry<T>>, incoming: Record<string, Entry<T>>) {
  const merged = { ...base };
  for (const [id, entry] of Object.entries(incoming)) {
    if (!merged[id] || entry.updatedAt > merged[id].updatedAt) merged[id] = entry;
  }
  return merged;
}

export function mergeProgress(base: Progress, incoming: Progress): Progress {
  return {
    lessons: mergeEntries(base.lessons, incoming.lessons),
    flags: mergeEntries(base.flags, incoming.flags),
  };
}

export function readProgress(key: string): Progress {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as Progress | null;
    return value?.lessons && value?.flags ? value : emptyProgress;
  } catch {
    return emptyProgress;
  }
}
