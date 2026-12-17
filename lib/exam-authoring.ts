import type { AdminExam, ExamDraft, ExamGroupDraft, ExamQuestionDraft } from './exam-api';

export class ExamDraftError extends Error {
  constructor(public field: string) {
    super(field);
  }
}
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object');
const fail = (field: string): never => {
  throw new ExamDraftError(field);
};
function text(value: unknown, field: string, min: number, max: number) {
  if (value == null && min === 0) return undefined;
  if (typeof value !== 'string' || value.trim().length < min || value.length > max)
    return fail(field);
  return value as string;
}
function integer(value: unknown, field: string, min: number, max: number) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
    return fail(field);
  return value as number;
}
function https(value: unknown, field: string, max: number) {
  const url = text(value, field, 0, max);
  if (url) {
    try {
      if (new URL(url).protocol !== 'https:') fail(field);
    } catch {
      fail(field);
    }
  }
  return url;
}
export function validateExamDraft(value: unknown): ExamDraft {
  if (!object(value)) return fail('exam');
  const slug = text(value.slug, 'slug', 1, 120)!;
  if (!/^[a-z0-9-]+$/.test(slug)) fail('slug');
  const title = text(value.title, 'title', 1, 200)!;
  if (!['MINI_TEST', 'FULL_TEST', 'PART_DRILL'].includes(String(value.testType))) fail('testType');
  const durationMinutes = integer(value.durationMinutes, 'durationMinutes', 5, 150);
  for (const field of ['isPremium', 'published', 'mediaReviewed'])
    if (typeof value[field] !== 'boolean') fail(field);
  const sourceUrl = https(value.sourceUrl, 'sourceUrl', 1000);
  const rightsNote = text(value.rightsNote, 'rightsNote', 0, 2000);
  if (value.expectedVersion != null)
    integer(value.expectedVersion, 'expectedVersion', 0, Number.MAX_SAFE_INTEGER);
  if (!Array.isArray(value.groups) || value.groups.length > 200) fail('groups (0–200)');
  const numbers = new Set<number>();
  const sources = new Set<string>();
  const positions = new Set<string>();
  const counts = [0, 0, 0, 0, 0, 0, 0, 0];
  const groups: ExamGroupDraft[] = (value.groups as unknown[]).map((entry, gi) => {
    const path = `groups[${gi}]`;
    if (!object(entry)) return fail(path);
    const sourceKey = text(entry.sourceKey, path + '.sourceKey', 1, 120)!;
    if (!/^[a-zA-Z0-9_-]+$/.test(sourceKey) || sources.has(sourceKey)) fail(path + '.sourceKey');
    sources.add(sourceKey);
    const part = integer(entry.part, path + '.part', 1, 7);
    const position = integer(entry.position, path + '.position', 0, 199);
    const positionKey = `${part}:${position}`;
    if (positions.has(positionKey)) fail(path + '.position');
    positions.add(positionKey);
    const instructions = text(entry.instructions, path + '.instructions', 0, 5000);
    const passage = text(entry.passage, path + '.passage', 0, 30000);
    const transcript = text(entry.transcript, path + '.transcript', 0, 30000);
    const audioUrl = https(entry.audioUrl, path + '.audioUrl', 500);
    const imageUrl = https(entry.imageUrl, path + '.imageUrl', 500);
    if (!Array.isArray(entry.questions) || !entry.questions.length || entry.questions.length > 200)
      fail(path + '.questions (1–200)');
    const questions: ExamQuestionDraft[] = (entry.questions as unknown[]).map((q, qi) => {
      const where = `${path}.questions[${qi}]`;
      if (!object(q)) return fail(where);
      const questionNumber = integer(q.questionNumber, where + '.questionNumber', 1, 200);
      if (numbers.has(questionNumber)) fail(where + '.questionNumber');
      numbers.add(questionNumber);
      counts[part]++;
      const skillTag = text(q.skillTag, where + '.skillTag', 1, 64)!;
      if (!/^[a-z0-9_]+$/.test(skillTag)) fail(where + '.skillTag');
      const prompt = text(q.prompt, where + '.prompt', 1, 5000)!;
      const explanationVi = text(q.explanationVi, where + '.explanationVi', 1, 10000)!;
      const keys = part === 2 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
      if (!Array.isArray(q.options) || q.options.length !== keys.length) fail(where + '.options');
      const seen = new Set<string>();
      const options = (q.options as unknown[]).map(option => {
        if (
          !object(option) ||
          typeof option.key !== 'string' ||
          !keys.includes(option.key) ||
          seen.has(option.key)
        )
          return fail(where + '.options.key');
        seen.add(option.key);
        return {
          key: option.key,
          text: text(option.text, where + '.options.text', part > 2 ? 1 : 0, 2000) ?? '',
        };
      });
      if (typeof q.correctKey !== 'string' || !seen.has(q.correctKey)) fail(where + '.correctKey');
      return {
        questionNumber,
        skillTag,
        prompt,
        options,
        correctKey: String(q.correctKey),
        explanationVi,
      };
    });
    questions.sort((a, b) => a.questionNumber - b.questionNumber);
    if (value.published) {
      if (part <= 4 && (!audioUrl || !value.mediaReviewed)) fail(path + '.reviewedAudio');
      if (part === 1 && !imageUrl) fail(path + '.imageUrl');
      if (part >= 6 && !passage?.trim()) fail(path + '.passage');
      if (
        value.testType === 'FULL_TEST' &&
        part !== 7 &&
        questions.length !== (part === 3 || part === 4 ? 3 : part === 6 ? 4 : 1)
      )
        fail(path + '.fullTestGroupSize');
    }
    return {
      sourceKey,
      part,
      position,
      instructions,
      passage,
      transcript,
      audioUrl,
      imageUrl,
      questions,
    };
  });
  groups.sort((a, b) => a.part - b.part || a.position - b.position);
  if (numbers.size > 200) fail('questionCount');
  if (value.published) {
    if (!sourceUrl || !rightsNote?.trim()) fail('sourceUrl / rightsNote');
    if (!numbers.size || Math.min(...numbers) !== 1 || Math.max(...numbers) !== numbers.size)
      fail('questionNumber (continuous from 1)');
    if (value.testType === 'PART_DRILL' && new Set(groups.map(group => group.part)).size !== 1)
      fail('PART_DRILL.partCount');
    if (value.testType === 'FULL_TEST') {
      if (
        durationMinutes !== 120 ||
        counts.some((count, part) => count !== [0, 6, 25, 39, 30, 30, 16, 54][part])
      )
        fail('FULL_TEST (120min; 6/25/39/30/30/16/54)');
      let next = 1;
      for (const group of groups)
        for (const question of group.questions)
          if (question.questionNumber !== next++) fail('FULL_TEST.numbering (Part/group order)');
    }
  }
  return {
    slug,
    title,
    testType: value.testType as ExamDraft['testType'],
    durationMinutes,
    isPremium: Boolean(value.isPremium),
    published: Boolean(value.published),
    sourceUrl,
    rightsNote,
    mediaReviewed: Boolean(value.mediaReviewed),
    groups,
    ...(value.expectedVersion == null ? {} : { expectedVersion: Number(value.expectedVersion) }),
  };
}
export function parseExamImport(raw: string): ExamDraft {
  return validateExamDraft(JSON.parse(raw));
}
export function editableExam(value: AdminExam): ExamDraft {
  return validateExamDraft({ ...value, expectedVersion: value.version });
}
