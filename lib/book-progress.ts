import type { ApiBook, BookProgress } from './vocabulary-api';

export type BookProgressDisplay = {
  percent: number;
  started?: boolean;
  completed?: boolean;
  loading?: boolean;
  detailLabel?: string;
  knownCount?: number;
  totalCount?: number;
  completedTopicCount?: number;
  topicCount?: number;
  flaggedCount?: number;
  unitShort?: string;
};
export type BookProgressTier =
  'hidden' | 'idle' | 'spark' | 'active' | 'momentum' | 'complete' | 'loading';
export type BookProgressState = Exclude<BookProgressTier, 'hidden'>;
const count = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

export function formatBookProgress(
  knownCount: number,
  totalCount: number
): BookProgressDisplay | undefined {
  if (!count(knownCount) || !count(totalCount) || totalCount === 0) return;
  return {
    percent: Math.min(100, (knownCount / totalCount) * 100),
    started: knownCount > 0,
    completed: knownCount >= totalCount,
    knownCount,
    totalCount,
  };
}
export function bookProgressPresentation(progress?: BookProgressDisplay) {
  if (!progress) return;
  const view = (
    state: BookProgressState,
    label: string,
    arcPercent: number,
    percent: number,
    subLabel?: string
  ) => ({ state, tier: state, label, primaryLabel: label, subLabel, arcPercent, percent });
  if (progress.loading) return view('loading', '', 0, 0);
  if (!Number.isFinite(progress.percent) || progress.percent < 0) return;
  if (progress.completed) return view('complete', '✓', 100, 100);
  const raw = Math.min(99, progress.percent),
    started = progress.started ?? raw > 0;
  if (!started) return view('idle', '0%', 0, 0);
  const spark = raw < 1,
    known = progress.knownCount;
  const useCount = spark && count(known) && known > 0 && known < 1000;
  return view(
    spark ? 'spark' : raw < 50 ? 'active' : 'momentum',
    useCount ? String(known) : spark ? '<1%' : `${Math.min(99, Math.round(raw))}%`,
    Math.max(12, raw),
    raw,
    useCount ? progress.unitShort : undefined
  );
}
/** All catalog books must have valid snapshots; partial series are unknown. */
export function summarizeShelfProgress(books: (BookProgressDisplay | undefined)[]) {
  if (
    !books.length ||
    books.some(
      b =>
        !b ||
        b.loading ||
        !bookProgressPresentation(b) ||
        !count(b.totalCount) ||
        !b.totalCount ||
        !count(b.knownCount) ||
        b.knownCount > b.totalCount
    )
  )
    return;
  const valid = books as BookProgressDisplay[];
  const totalCount = valid.reduce((s, b) => s + b.totalCount!, 0),
    knownCount = valid.reduce((s, b) => s + b.knownCount!, 0);
  if (!count(totalCount) || !count(knownCount)) return;
  const completed = valid.every(b => b.completed),
    raw = valid.reduce((s, b) => s + Math.min(100, b.percent) * b.totalCount!, 0) / totalCount;
  return {
    knownCount,
    totalCount,
    percent: completed ? 100 : Math.min(99, raw),
    completed,
    started: valid.some(b => b.started),
    completedTopicCount: valid.reduce((s, b) => s + (b.completedTopicCount ?? 0), 0),
    topicCount: valid.reduce((s, b) => s + (b.topicCount ?? 0), 0),
  };
}
export function computeVocabularyBookProgress(
  book: Pick<ApiBook, 'id' | 'slug' | 'wordCount' | 'topicCount'>,
  progress?: BookProgress
): BookProgressDisplay | undefined {
  if (!progress || progress.bookId !== book.id || progress.bookSlug !== book.slug) return;
  if (
    ![
      progress.wordCount,
      progress.knownCount,
      progress.flaggedCount,
      progress.topicCount,
      progress.completedTopicCount,
    ].every(count)
  )
    return;
  // Do not combine a progress snapshot with a different catalog revision.
  if (
    progress.wordCount !== book.wordCount ||
    progress.topicCount !== book.topicCount ||
    progress.completedTopicCount > progress.topicCount ||
    progress.knownCount > progress.wordCount ||
    progress.flaggedCount > progress.wordCount
  )
    return;
  const display = formatBookProgress(progress.knownCount, progress.wordCount);
  if (!display) return;
  return {
    ...display,
    completedTopicCount: progress.completedTopicCount,
    topicCount: progress.topicCount,
    flaggedCount: progress.flaggedCount,
  };
}
