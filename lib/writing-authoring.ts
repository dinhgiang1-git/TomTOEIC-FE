import type { AdminWritingPrompt, WritingPromptDraft, WritingTaskType } from './writing-api';
export class WritingDraftError extends Error {}
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
export function parseWritingPrompt(source: string): WritingPromptDraft {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new WritingDraftError('JSON');
  }
  if (!object(value)) throw new WritingDraftError('JSON');
  const text = (key: string, max: number, required = true) => {
    const entry = value[key];
    if (!required && (entry == null || entry === '')) return undefined;
    if (typeof entry !== 'string' || !entry.trim() || entry.length > max)
      throw new WritingDraftError(key);
    return entry;
  };
  const integer = (key: string, min: number, max: number) => {
    const entry = value[key];
    if (typeof entry !== 'number' || !Number.isInteger(entry) || entry < min || entry > max)
      throw new WritingDraftError(key);
    return entry;
  };
  const url = (key: string, max: number) => {
    const entry = text(key, max, false);
    if (!entry) return undefined;
    try {
      const parsed = new URL(entry);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error();
    } catch {
      throw new WritingDraftError(key);
    }
    return entry;
  };
  const slug = text('slug', 120)!;
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) throw new WritingDraftError('slug');
  if (!['PHOTO_SENTENCE', 'EMAIL_REPLY', 'OPINION'].includes(String(value.taskType)))
    throw new WritingDraftError('taskType');
  if (typeof value.published !== 'boolean') throw new WritingDraftError('published');
  const minWords = integer('minWords', 0, 1000);
  const maxWords = integer('maxWords', 1, 1000);
  if (minWords > maxWords) throw new WritingDraftError('minWords/maxWords');
  if (!Array.isArray(value.rubric) || value.rubric.length < 1 || value.rubric.length > 8)
    throw new WritingDraftError('rubric');
  const rubric = value.rubric.map(item => {
    if (
      !object(item) ||
      typeof item.key !== 'string' ||
      !/^[a-z0-9_]{1,64}$/.test(item.key) ||
      typeof item.label !== 'string' ||
      !item.label.trim() ||
      item.label.length > 100 ||
      typeof item.description !== 'string' ||
      !item.description.trim() ||
      item.description.length > 2000 ||
      typeof item.weight !== 'number' ||
      !Number.isInteger(item.weight) ||
      item.weight < 1 ||
      item.weight > 100
    )
      throw new WritingDraftError('rubric');
    return { key: item.key, label: item.label, weight: item.weight, description: item.description };
  });
  if (
    new Set(rubric.map(item => item.key)).size !== rubric.length ||
    rubric.reduce((sum, item) => sum + item.weight, 0) !== 100
  )
    throw new WritingDraftError('rubric');
  const imageUrl = url('imageUrl', 500);
  const sourceUrl = url('sourceUrl', 1000);
  const rightsNote = text('rightsNote', 2000, false);
  const sampleAnswer = text('sampleAnswer', 10000, false);
  if (
    value.published &&
    (!sourceUrl || !rightsNote || (value.taskType === 'PHOTO_SENTENCE' && !imageUrl))
  )
    throw new WritingDraftError('publication');
  const expectedVersion = value.expectedVersion;
  if (
    expectedVersion !== undefined &&
    (typeof expectedVersion !== 'number' ||
      !Number.isInteger(expectedVersion) ||
      expectedVersion < 1)
  )
    throw new WritingDraftError('expectedVersion');
  return {
    slug,
    title: text('title', 200)!,
    taskType: value.taskType as WritingTaskType,
    instructions: text('instructions', 10000)!,
    minWords,
    maxWords,
    timeLimitSeconds: integer('timeLimitSeconds', 30, 3600),
    rubric,
    published: value.published,
    ...(sampleAnswer ? { sampleAnswer } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(rightsNote ? { rightsNote } : {}),
    ...(expectedVersion !== undefined ? { expectedVersion: expectedVersion as number } : {}),
  };
}
export function editableWritingPrompt(item: AdminWritingPrompt): WritingPromptDraft {
  return {
    slug: item.slug,
    title: item.title,
    taskType: item.taskType,
    instructions: item.instructions,
    minWords: item.minWords,
    maxWords: item.maxWords,
    timeLimitSeconds: item.timeLimitSeconds,
    rubric: item.rubric.map(value => ({ ...value })),
    ...(item.sampleAnswer ? { sampleAnswer: item.sampleAnswer } : {}),
    published: item.published,
    imageUrl: item.imageUrl ?? undefined,
    sourceUrl: item.sourceUrl ?? undefined,
    rightsNote: item.rightsNote ?? undefined,
    expectedVersion: item.version,
  };
}
