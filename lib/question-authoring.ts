import type { AdminQuestion, QuestionDraft } from './assessment-api';

export class QuestionDraftError extends Error {
  constructor(
    public field: string,
    public index?: number
  ) {
    super(field);
  }
}
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object');
const fields = [
  'sourceKey',
  'part',
  'skillTag',
  'difficulty',
  'prompt',
  'passage',
  'audioUrl',
  'imageUrl',
  'options',
  'correctKey',
  'explanationVi',
  'active',
  'sourceUrl',
  'rightsNote',
  'mediaReviewed',
  'expectedVersion',
] as const;
export function validateQuestionDraft(value: unknown, index?: number): QuestionDraft {
  const fail = (field: string): never => {
    throw new QuestionDraftError(field, index);
  };
  if (!object(value)) return fail('question');
  function text(field: string, min: number, max: number) {
    const item = (value as Record<string, unknown>)[field];
    if (typeof item !== 'string' || item.trim().length < min || item.length > max) fail(field);
  }
  text('sourceKey', 1, 120);
  if (!/^[a-zA-Z0-9_-]+$/.test(String(value.sourceKey))) fail('sourceKey');
  text('skillTag', 1, 64);
  if (!/^[a-z0-9_]+$/.test(String(value.skillTag))) fail('skillTag');
  if (
    typeof value.part !== 'number' ||
    !Number.isInteger(value.part) ||
    value.part < 1 ||
    value.part > 7
  )
    fail('part');
  if (
    typeof value.difficulty !== 'number' ||
    !Number.isFinite(value.difficulty) ||
    value.difficulty < -3 ||
    value.difficulty > 3
  )
    fail('difficulty');
  text('prompt', 1, 5000);
  text('explanationVi', 1, 10000);
  if (typeof value.active !== 'boolean') fail('active');
  if (typeof value.mediaReviewed !== 'boolean') fail('mediaReviewed');
  for (const [field, max] of [
    ['passage', 20000],
    ['audioUrl', 500],
    ['imageUrl', 500],
    ['sourceUrl', 1000],
    ['rightsNote', 2000],
  ] as const) {
    if (value[field] != null) text(field, 0, max);
  }
  for (const field of ['audioUrl', 'imageUrl', 'sourceUrl']) {
    if (value[field]) {
      try {
        if (new URL(String(value[field])).protocol !== 'https:') fail(field);
      } catch {
        fail(field);
      }
    }
  }
  const keys = value.part === 2 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
  if (!Array.isArray(value.options) || value.options.length !== keys.length) fail('options');
  const options = value.options as unknown[];
  if (new Set(options.map(item => (object(item) ? item.key : null))).size !== keys.length)
    fail('options');
  options.forEach(item => {
    if (
      !object(item) ||
      !keys.includes(String(item.key)) ||
      typeof item.text !== 'string' ||
      item.text.length > 2000 ||
      (Number(value.part) > 2 && !item.text.trim())
    )
      fail('options');
  });
  if (!keys.includes(String(value.correctKey))) fail('correctKey');
  if (
    value.expectedVersion != null &&
    (typeof value.expectedVersion !== 'number' ||
      !Number.isInteger(value.expectedVersion) ||
      value.expectedVersion < 0)
  )
    fail('expectedVersion');
  if (value.active) {
    if (!value.sourceUrl) fail('sourceUrl');
    if (!String(value.rightsNote ?? '').trim()) fail('rightsNote');
    if (Number(value.part) <= 4 && !value.audioUrl) fail('audioUrl');
    if (value.part === 1 && !value.imageUrl) fail('imageUrl');
    if (Number(value.part) >= 6 && !String(value.passage ?? '').trim()) fail('passage');
    if (Number(value.part) <= 4 && value.mediaReviewed !== true) fail('mediaReviewed');
  }
  return Object.fromEntries(
    fields.filter(field => value[field] != null).map(field => [field, value[field]])
  ) as QuestionDraft;
}
export function parseQuestionImport(raw: string): QuestionDraft[] {
  const value: unknown = JSON.parse(raw);
  const questions = Array.isArray(value) ? value : object(value) ? value.questions : null;
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 500)
    throw new QuestionDraftError('questions (1–500)');
  const keys = new Set<string>();
  return questions.map((item, index) => {
    const draft = validateQuestionDraft(item, index);
    if (keys.has(draft.sourceKey)) throw new QuestionDraftError('sourceKey (duplicate)', index);
    keys.add(draft.sourceKey);
    return draft;
  });
}
export function editableQuestion(value: AdminQuestion): QuestionDraft {
  return validateQuestionDraft({ ...value, expectedVersion: value.version });
}
