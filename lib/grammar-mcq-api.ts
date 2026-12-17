import { apiUrl, auth } from './auth';
import { ApiError } from './vocabulary-api';
export const grammarTraps = [
  'WORD_FAMILY',
  'SV_AGREEMENT',
  'TENSE_VOICE',
  'PRONOUN_CASE',
  'DETERMINER',
  'PREPOSITION',
  'CONJ_VS_PREP',
  'RELATIVE_CLAUSE',
] as const;
export type GrammarMcq = {
  id: string;
  patternId: string;
  revision: number;
  before: string;
  after: string;
  options: { index: number; text: string }[];
  trap: (typeof grammarTraps)[number];
};
export type GrammarMcqResult = { correct: boolean; correctIndex: number; explanations: string[] };
export type GrammarMcqDraft = {
  id: string | null;
  revision: number;
  patternId: string;
  exampleId: string;
  blankStart: number;
  blankEnd: number;
  options: string[];
  correctIndex: number;
  explanations: string[];
  trap: (typeof grammarTraps)[number];
  published: boolean;
  reviewed: boolean;
};
export type StoredGrammarMcq = {
  id: string;
  patternId: string;
  exampleId: string;
  sourceSentence: string;
  document: string;
  revision: number;
  published: boolean;
};
async function request<T>(
  path: string,
  signal: AbortSignal,
  body?: unknown,
  privateRequest = false
): Promise<T> {
  const init: RequestInit = {
    method: body === undefined ? 'GET' : 'POST',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  const response = privateRequest ? await auth.fetch(path, init) : await auth.learning(path, init);
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new ApiError(response.status, problem?.detail ?? 'Chưa tải được bài trắc nghiệm.');
  }
  return response.json() as Promise<T>;
}
export async function loadGrammarMcq(patternId: string, signal: AbortSignal) {
  const data = await request<GrammarMcq[]>(
    `/api/grammar/patterns/${encodeURIComponent(patternId)}/mcq`,
    signal
  );
  if (
    !Array.isArray(data) ||
    data.some(
      q =>
        q.patternId !== patternId ||
        !Number.isInteger(q.revision) ||
        q.revision < 0 ||
        typeof q.id !== 'string' ||
        !q.id ||
        typeof q.before !== 'string' ||
        typeof q.after !== 'string' ||
        !Array.isArray(q.options) ||
        q.options.length !== 4 ||
        new Set(q.options.map(o => o.index)).size !== 4 ||
        q.options.some(
          o => !Number.isInteger(o.index) || o.index < 0 || o.index > 3 || !o.text?.trim()
        )
    )
  )
    throw new ApiError(502, 'Dữ liệu trắc nghiệm chưa hợp lệ.');
  return data;
}
export async function checkGrammarMcq(
  question: GrammarMcq,
  selectedIndex: number,
  signal: AbortSignal
) {
  if (!question.options.some(o => o.index === selectedIndex)) throw new Error('Invalid option');
  const data = await request<GrammarMcqResult>(
    `/api/grammar/mcq/${encodeURIComponent(question.id)}/check`,
    signal,
    { revision: question.revision, selectedIndex }
  );
  if (
    typeof data.correct !== 'boolean' ||
    data.correct !== (selectedIndex === data.correctIndex) ||
    !Number.isInteger(data.correctIndex) ||
    data.correctIndex < 0 ||
    data.correctIndex > 3 ||
    !Array.isArray(data.explanations) ||
    data.explanations.length !== 4 ||
    data.explanations.some(x => typeof x !== 'string')
  )
    throw new ApiError(502, 'Kết quả trắc nghiệm chưa hợp lệ.');
  return data;
}
export function validateGrammarMcqDraft(value: unknown): GrammarMcqDraft {
  const q = value as GrammarMcqDraft;
  if (
    !q ||
    !q.patternId ||
    !q.exampleId ||
    !(q.id === null || typeof q.id === 'string') ||
    !Number.isInteger(q.revision) ||
    q.revision < 0 ||
    !Number.isInteger(q.blankStart) ||
    !Number.isInteger(q.blankEnd) ||
    q.blankStart < 0 ||
    q.blankEnd <= q.blankStart
  )
    throw new Error('Chọn ví dụ nguồn và vị trí chỗ trống hợp lệ.');
  if (
    !Array.isArray(q.options) ||
    q.options.length !== 4 ||
    q.options.some(s => typeof s !== 'string' || !s.trim()) ||
    new Set(q.options.map(s => s.normalize('NFKC').trim().toLowerCase())).size !== 4 ||
    !Number.isInteger(q.correctIndex) ||
    q.correctIndex < 0 ||
    q.correctIndex > 3
  )
    throw new Error('Cần bốn lựa chọn khác nhau và một chỉ số đáp án 0–3.');
  if (
    !Array.isArray(q.explanations) ||
    q.explanations.length !== 4 ||
    q.explanations.some(s => typeof s !== 'string' || !s.trim()) ||
    !grammarTraps.includes(q.trap)
  )
    throw new Error('Cần nhóm bẫy và giải thích cho từng lựa chọn.');
  if (
    typeof q.published !== 'boolean' ||
    typeof q.reviewed !== 'boolean' ||
    (q.published && !q.reviewed)
  )
    throw new Error('Cần người biên tập duyệt tính duy nhất trước khi xuất bản.');
  return {
    id: q.id,
    revision: q.revision,
    patternId: q.patternId,
    exampleId: q.exampleId,
    blankStart: q.blankStart,
    blankEnd: q.blankEnd,
    options: q.options,
    correctIndex: q.correctIndex,
    explanations: q.explanations,
    trap: q.trap,
    published: q.published,
    reviewed: q.reviewed,
  };
}
export const loadAdminGrammarMcq = (patternId: string, signal: AbortSignal) =>
  request<StoredGrammarMcq[]>(
    `/api/admin/grammar/mcq?patternId=${encodeURIComponent(patternId)}`,
    signal,
    undefined,
    true
  );
export const suggestGrammarMcq = (patternId: string, signal: AbortSignal) =>
  request<GrammarMcqDraft[]>(
    `/api/admin/grammar/mcq/suggestions?patternId=${encodeURIComponent(patternId)}`,
    signal,
    undefined,
    true
  );
export const validateAdminGrammarMcq = (draft: GrammarMcqDraft, signal: AbortSignal) =>
  request<{ valid: boolean; linguisticUniqueness: string }>(
    '/api/admin/grammar/mcq/validate',
    signal,
    validateGrammarMcqDraft(draft),
    true
  );
export const saveAdminGrammarMcq = (draft: GrammarMcqDraft, signal: AbortSignal) =>
  request<StoredGrammarMcq>('/api/admin/grammar/mcq', signal, validateGrammarMcqDraft(draft), true);
