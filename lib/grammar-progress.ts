export const grammarProgressKeyV1 = 'tomtoeic/grammar-progress/v1';
export const grammarProgressKeyV2 = 'tomtoeic/grammar-progress/v2';
export const grammarProgressEvent = 'tomtoeic:grammar-progress';
export type GrammarPracticeMode =
  'mix' | 'mcq' | 'tiles' | 'error_spot' | 'cloze' | 'vi_en' | 'en_vi';
const grammarModes: GrammarPracticeMode[] = [
  'mix',
  'mcq',
  'tiles',
  'error_spot',
  'cloze',
  'vi_en',
  'en_vi',
];
export type PracticeResult = { total: number; graded: number; correct: number };
export type PatternProgressRecord = {
  practiceFinished?: boolean;
  lastResult?: PracticeResult;
  completedModes?: GrammarPracticeMode[];
  quickCheckDone?: boolean;
  ruleRead: boolean;
  viewedExamples: number[];
  totalExamples: number;
  practiceBestRatio: number;
  hasPractice: boolean;
  mastered: boolean;
  cachedPercent: number;
  updatedAt: number;
  // Effort can reach .8 without passing. Never infer mastery from that number.
  practicePassed?: boolean;
  practiceKnown?: boolean;
  masterySuppressed?: boolean;
  exampleKeys?: string[];
  masterySource?: 'practice' | 'study_only' | 'manual';
};
export type LessonProgressMap = Record<number, PatternProgressRecord>;
export type GrammarBossRecord = {
  version: string;
  correct: number;
  total: number;
  passed: true;
  updatedAt: number;
};
export type GrammarProgressV2 = {
  version: 2;
  lessons: Record<string, LessonProgressMap>;
  boss?: Record<string, GrammarBossRecord>;
};
export type PracticeProgress = {
  answered: number;
  correct: number;
  total: number;
  graded: number;
  firstScore?: PracticeResult;
};
export type PatternProgressPatch = Partial<
  Omit<PatternProgressRecord, 'cachedPercent' | 'updatedAt'>
>;
export const emptyGrammarProgress = (): GrammarProgressV2 => ({ version: 2, lessons: {} });
const integer = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const ratio = (n: unknown) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
const object = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x);
// Match the translation mode that is actually available in the learner UI.
export function countPlayableTranslations(content: {
  exercises: unknown[];
  exercisesByDirection?: Record<string, unknown[] | undefined>;
}): number {
  return content.exercisesByDirection
    ? (content.exercisesByDirection['en-vi']?.length ?? 0)
    : content.exercises.length;
}
export function hasNewPracticeAvailable(record?: Partial<PatternProgressRecord>): boolean {
  return (
    record?.mastered === true &&
    record.masterySource === 'study_only' &&
    record.hasPractice === true &&
    !record.practicePassed
  );
}
export function computePatternProgress(record?: Partial<PatternProgressRecord>): number {
  if (!record) return 0;
  if (record.mastered) return 100;
  const total = integer(record.totalExamples) ? record.totalExamples! : 0;
  const viewed = new Set(
    (Array.isArray(record.viewedExamples) ? record.viewedExamples : []).filter(
      i => integer(i) && i < total
    )
  ).size;
  // Unknown practice availability retains its weight, so outages cannot award completion.
  const practice =
    record.hasPractice === true ||
    record.practiceKnown === false ||
    record.hasPractice === undefined;
  const weight = 20 + (total > 0 ? 30 : 0) + (practice ? 50 : 0);
  const score =
    (record.ruleRead ? 20 : 0) +
    (total > 0 ? (30 * viewed) / total : 0) +
    (practice
      ? 50 * (record.practicePassed ? 1 : Math.min(0.8, ratio(record.practiceBestRatio)))
      : 0);
  // An explicit unmark must remain visually distinct from mastered, even if all evidence was complete.
  return Math.min(record.masterySuppressed ? 99 : 100, Math.round((100 * score) / weight));
}
export function computeLessonProgress(map: LessonProgressMap | undefined, patternCount: number) {
  const count = integer(patternCount) ? patternCount : 0;
  let sum = 0,
    masteredCount = 0,
    inProgressCount = 0;
  for (const [key, record] of Object.entries(map ?? {})) {
    const index = Number(key);
    if (
      !/^(0|[1-9]\d*)$/.test(key) ||
      !integer(index) ||
      index >= count ||
      !record ||
      typeof record !== 'object'
    )
      continue;
    const percent = computePatternProgress(record);
    sum += percent;
    if (record.mastered) masteredCount++;
    else if (percent > 0) inProgressCount++;
  }
  return {
    percent: count ? (masteredCount === count ? 100 : Math.min(99, Math.round(sum / count))) : 0,
    masteredCount,
    inProgressCount,
    progressSum: sum,
  };
}
export function computeBookProgress(
  progress: GrammarProgressV2,
  bookSlug: string,
  lessons: { id: string; patternCount: number }[]
) {
  let sum = 0,
    totalPatterns = 0,
    masteredCount = 0;
  for (const lesson of lessons) {
    const count = integer(lesson.patternCount) ? lesson.patternCount : 0;
    const state = computeLessonProgress(progress.lessons[`${bookSlug}:${lesson.id}`], count);
    sum += state.progressSum;
    totalPatterns += count;
    masteredCount += state.masteredCount;
  }
  const rawPercent = totalPatterns ? sum / totalPatterns : 0;
  const completed = totalPatterns > 0 && masteredCount === totalPatterns;
  return {
    percent: completed ? 100 : Math.min(99, Math.round(rawPercent)),
    rawPercent,
    masteredCount,
    totalPatterns,
    started: sum > 0,
    completed,
  };
}
/** Shelf uses actual lesson bounds from the existing public books response, never a prefix-only guess. */
export function computeShelfGrammarBookProgress(
  progress: GrammarProgressV2,
  bookSlug: string,
  totalPatterns: number,
  lessons?: { id: string; patternCount: number }[]
) {
  if (!integer(totalPatterns) || totalPatterns === 0 || !Array.isArray(lessons)) return;
  const ids = new Set<string>();
  let total = 0;
  for (const lesson of lessons) {
    if (
      !lesson ||
      typeof lesson.id !== 'string' ||
      !lesson.id ||
      ids.has(lesson.id) ||
      !integer(lesson.patternCount)
    )
      return;
    ids.add(lesson.id);
    total += lesson.patternCount;
  }
  if (total !== totalPatterns) return;
  return computeBookProgress(progress, bookSlug, lessons);
}

function validResult(value: unknown): value is PracticeResult {
  if (!object(value)) return false;
  const { total, graded, correct } = value;
  return (
    typeof total === 'number' &&
    integer(total) &&
    total > 0 &&
    typeof graded === 'number' &&
    integer(graded) &&
    graded <= total &&
    typeof correct === 'number' &&
    integer(correct) &&
    correct <= graded
  );
}

function readResult(value: unknown): PracticeResult | undefined {
  if (!validResult(value)) return;
  const { total, graded, correct } = value;
  return { total, graded, correct };
}

function normalize(input: unknown): PatternProgressRecord {
  const r = object(input) ? input : {};
  const total = integer(r.totalExamples) ? (r.totalExamples as number) : 0;
  const record: PatternProgressRecord = {
    ...(typeof r.practiceFinished === 'boolean' ? { practiceFinished: r.practiceFinished } : {}),
    ...(r.lastResult ? { lastResult: readResult(r.lastResult) } : {}),
    ...(Array.isArray(r.completedModes)
      ? {
          completedModes: [
            ...new Set(
              r.completedModes.filter((m): m is GrammarPracticeMode =>
                grammarModes.includes(m as GrammarPracticeMode)
              )
            ),
          ].sort(),
        }
      : {}),
    ...(r.quickCheckDone === true ? { quickCheckDone: true } : {}),
    ruleRead: r.ruleRead === true,
    viewedExamples: [
      ...new Set(
        (Array.isArray(r.viewedExamples) ? r.viewedExamples : []).filter(
          i => integer(i) && i < total
        )
      ),
    ].sort((a, b) => a - b),
    totalExamples: total,
    practiceBestRatio: ratio(r.practiceBestRatio),
    hasPractice: r.hasPractice === true,
    mastered: r.mastered === true,
    practicePassed: r.practicePassed === true,
    practiceKnown: r.practiceKnown === true,
    masterySuppressed: r.masterySuppressed === true,
    cachedPercent: 0,
    ...(['practice', 'study_only', 'manual'].includes(String(r.masterySource))
      ? { masterySource: r.masterySource as PatternProgressRecord['masterySource'] }
      : r.mastered === true
        ? { masterySource: r.practicePassed === true ? ('practice' as const) : ('manual' as const) }
        : {}),
    updatedAt: typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0,
    ...(Array.isArray(r.exampleKeys) &&
    r.exampleKeys.length === total &&
    r.exampleKeys.every(k => typeof k === 'string')
      ? { exampleKeys: r.exampleKeys as string[] }
      : {}),
  };
  record.cachedPercent = computePatternProgress(record);
  return record;
}
export function migrateGrammarProgressV1(input: unknown): GrammarProgressV2 {
  const result = emptyGrammarProgress();
  if (!object(input)) return result;
  for (const [id, indices] of Object.entries(input)) {
    if (!Array.isArray(indices)) continue;
    const lesson: LessonProgressMap = {};
    for (const index of indices)
      if (integer(index))
        lesson[index] = normalize({
          ruleRead: true,
          totalExamples: 0,
          practiceBestRatio: 1,
          hasPractice: false,
          practiceKnown: true,
          mastered: true,
          updatedAt: Date.now(),
        });
    if (Object.keys(lesson).length)
      Object.defineProperty(result.lessons, id, {
        value: lesson,
        enumerable: true,
        writable: true,
        configurable: true,
      });
  }
  return result;
}
function parseV2(input: unknown): GrammarProgressV2 | undefined {
  if (!object(input) || input.version !== 2 || !object(input.lessons)) return;
  const result = emptyGrammarProgress();
  for (const [id, source] of Object.entries(input.lessons)) {
    if (!object(source)) continue;
    const lesson: LessonProgressMap = {};
    for (const [index, r] of Object.entries(source))
      if (/^(0|[1-9]\d*)$/.test(index) && integer(Number(index)) && object(r))
        lesson[Number(index)] = normalize(r);
    Object.defineProperty(result.lessons, id, {
      value: lesson,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  if (object(input.boss)) {
    result.boss = {};
    for (const [id, r] of Object.entries(input.boss))
      if (
        object(r) &&
        typeof r.version === 'string' &&
        r.version &&
        integer(r.correct) &&
        integer(r.total) &&
        Number(r.total) > 0 &&
        Number(r.correct) <= Number(r.total) &&
        Number(r.correct) / Number(r.total) >= 0.8 &&
        r.passed === true
      )
        Object.defineProperty(result.boss, id, {
          value: {
            version: r.version,
            correct: r.correct,
            total: r.total,
            passed: true,
            updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : 0,
          },
          enumerable: true,
        });
  }
  return result;
}
export function readGrammarProgressV2(): GrammarProgressV2 {
  if (typeof window === 'undefined') return emptyGrammarProgress();
  try {
    const raw = window.localStorage.getItem(grammarProgressKeyV2);
    if (raw) {
      try {
        const valid = parseV2(JSON.parse(raw));
        if (valid) return valid;
      } catch {}
    }
    const legacy = window.localStorage.getItem(grammarProgressKeyV1);
    if (!legacy) return emptyGrammarProgress();
    const migrated = migrateGrammarProgressV1(JSON.parse(legacy));
    try {
      window.localStorage.setItem(grammarProgressKeyV2, JSON.stringify(migrated));
    } catch {
      /* v1 remains the durable fallback. */
    }
    return migrated;
  } catch {
    return emptyGrammarProgress();
  }
}
export function practiceProgressPatch(value: PracticeProgress): PatternProgressPatch | undefined {
  const { answered, correct, total, graded } = value;
  if (
    ![answered, correct, total, graded].every(integer) ||
    !total ||
    answered > total ||
    correct > graded ||
    graded > answered
  )
    return;
  const passed = answered === total && graded === total && correct / total >= 0.8;
  return {
    practiceFinished: answered === total,
    ...(answered === total && validResult(value.firstScore) && value.firstScore.total === total
      ? { lastResult: value.firstScore }
      : {}),
    practiceBestRatio: passed ? 1 : Math.min(0.8, answered / total),
    practicePassed: passed,
    hasPractice: true,
    practiceKnown: true,
  };
}
export function updatePatternProgress(
  storageId: string,
  index: number,
  patch: PatternProgressPatch
): { ok: boolean; progress: GrammarProgressV2; record?: PatternProgressRecord } {
  const progress = readGrammarProgressV2();
  if (typeof window === 'undefined' || !storageId || !integer(index))
    return { ok: false, progress };
  const old = normalize(progress.lessons[storageId]?.[index]);
  const total = patch.totalExamples ?? old.totalExamples;
  let viewed = old.viewedExamples;
  if (
    patch.exampleKeys &&
    old.exampleKeys &&
    JSON.stringify(patch.exampleKeys) !== JSON.stringify(old.exampleKeys)
  ) {
    const keys = new Set(old.viewedExamples.map(i => old.exampleKeys![i]));
    viewed = patch.exampleKeys.flatMap((key, i) => (keys.has(key) ? [i] : []));
  } else if (
    patch.totalExamples !== undefined &&
    patch.totalExamples !== old.totalExamples &&
    !old.exampleKeys
  )
    viewed = [];
  const next = normalize({
    ...old,
    ...patch,
    totalExamples: total,
    viewedExamples: [...viewed, ...(patch.viewedExamples ?? [])],
    practiceBestRatio: Math.max(old.practiceBestRatio, ratio(patch.practiceBestRatio)),
    ...(old.practiceFinished ? { practiceFinished: true } : {}),
    practicePassed: old.practicePassed || patch.practicePassed === true,
    ...(old.completedModes || patch.completedModes
      ? { completedModes: [...(old.completedModes ?? []), ...(patch.completedModes ?? [])] }
      : {}),
    quickCheckDone: old.quickCheckDone || patch.quickCheckDone === true,
  });
  if (patch.mastered !== undefined) {
    next.masterySuppressed = !patch.mastered;
    if (patch.mastered) next.masterySource = 'manual';
    else delete next.masterySource;
  } else {
    const newEvidence =
      (!old.ruleRead && next.ruleRead) ||
      (patch.viewedExamples?.some(i => !viewed.includes(i)) ?? false) ||
      patch.practiceFinished === true ||
      patch.practicePassed === true;
    if (newEvidence) next.masterySuppressed = false;
    if (!next.masterySuppressed) {
      if (next.practiceFinished || next.practicePassed) {
        next.mastered = true;
        if (patch.practiceFinished || patch.practicePassed === true || !old.mastered)
          next.masterySource = 'practice';
      } else if (
        !next.mastered &&
        next.practiceKnown &&
        !next.hasPractice &&
        next.ruleRead &&
        next.viewedExamples.length === next.totalExamples
      ) {
        next.mastered = true;
        next.masterySource = 'study_only';
      }
    }
  }
  next.cachedPercent = computePatternProgress(next);
  const comparable = (r: PatternProgressRecord) => JSON.stringify({ ...r, updatedAt: 0 });
  if (progress.lessons[storageId]?.[index] && comparable(old) === comparable(next))
    return { ok: true, progress, record: old };
  next.updatedAt = Date.now();
  const updated = {
    ...progress,
    lessons: {
      ...progress.lessons,
      [storageId]: { ...progress.lessons[storageId], [index]: next },
    },
  };
  try {
    window.localStorage.setItem(grammarProgressKeyV2, JSON.stringify(updated));
  } catch {
    return { ok: false, progress };
  }
  window.dispatchEvent(new Event(grammarProgressEvent));
  return { ok: true, progress: updated, record: next };
}

/** A browser record of a complete server-graded boss attempt, independent of pattern mastery. */
export function recordLessonBoss(
  storageId: string,
  result: { version: string; complete: boolean; passed: boolean; correct: number; total: number }
) {
  const progress = readGrammarProgressV2();
  if (
    typeof window === 'undefined' ||
    !storageId ||
    typeof result.version !== 'string' ||
    !result.version ||
    result.complete !== true ||
    result.passed !== true ||
    !integer(result.correct) ||
    !integer(result.total) ||
    !result.total ||
    result.correct > result.total ||
    result.correct / result.total < 0.8
  )
    return false;
  const previous = progress.boss?.[storageId];
  if (previous && previous.correct / previous.total >= result.correct / result.total) return true;
  const next = {
    ...progress,
    boss: {
      ...progress.boss,
      [storageId]: {
        version: result.version,
        correct: result.correct,
        total: result.total,
        passed: true as const,
        updatedAt: Date.now(),
      },
    },
  };
  try {
    window.localStorage.setItem(grammarProgressKeyV2, JSON.stringify(next));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(grammarProgressEvent));
  return true;
}
