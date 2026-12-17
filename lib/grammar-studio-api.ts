import { apiUrl, auth } from './auth';
import { ApiError } from './vocabulary-api';
import type { FormulaToken, HighlightSpan } from './grammar-studio';
import type { GrammarMcq } from './grammar-mcq-api';
export type GrammarBlueprint = {
  formulaTokens: FormulaToken[];
  anchorExampleId: string;
  anchorSpans: HighlightSpan[];
  bulletRules: string[];
  mistakes: { wrong: string; right: string; reasonVi: string }[];
  quickCheck?: { promptVi: string; options: string[]; correctIndex: number; explanationVi: string };
  exampleHighlights: Record<string, HighlightSpan[]>;
};
export type GrammarStudio = {
  patternId: string;
  availability: 'absent' | 'stale' | 'ready';
  revision: number;
  blueprint?: GrammarBlueprint;
};
export type GrammarCloze = {
  id: string;
  patternId: string;
  revision: number;
  before: string;
  after: string;
  trap: string;
};
export type GrammarErrorSpot = {
  id: string;
  patternId: string;
  revision: number;
  tokens: string[];
  correctionOptions: { index: number; text: string }[];
  trap: string;
};
export type GrammarClozeResult = {
  correct: boolean;
  referenceAnswer: string;
  explanationVi: string;
};
export type GrammarErrorResult = {
  correct: boolean;
  correctTokenStart: number;
  correctTokenEnd: number;
  correctIndex: number;
  correctedSentence: string;
  explanationVi: string;
};
export type BossTile = {
  id: string;
  revision: 0;
  promptVi: string;
  tokens: { id: string; text: string }[];
};
export type BossItem =
  | { id: string; kind: 'cloze'; question: GrammarCloze }
  | { id: string; kind: 'mcq'; question: GrammarMcq }
  | { id: string; kind: 'error_spot'; question: GrammarErrorSpot }
  | { id: string; kind: 'tiles'; question: BossTile };
export type BossQuiz = {
  mode: string;
  reviewSessionId: string;
  questionMix: { mcq: number; tiles: number; cloze: number; errorSpot: number };
  lessonId: string;
  available: boolean;
  version: string;
  coverage: {
    patternCount: number;
    coveredPatternCount: number;
    itemsPerPattern: number;
    missingPatternIds: string[];
  };
  items: BossItem[];
};
export type BossAnswer = {
  id: string;
  selectedIndex?: number;
  errorTokenStart?: number;
  errorTokenEnd?: number;
  answer?: string;
};
export type BossResult = {
  pointsAwarded: number;
  crownAwarded: boolean;
  items: Diagnosis[];
  byTrap: { trap: string; correct: number; total: number }[];
  byLesson: { lessonId: string; correct: number; total: number }[];
  lessonId: string;
  version: string;
  complete: boolean;
  passed: boolean;
  correct: number;
  total: number;
  byPattern: { patternId: string; correct: number; total: number }[];
};
export async function studioRequest<T>(
  path: string,
  signal?: AbortSignal,
  body?: unknown
): Promise<T> {
  const response = await auth.learning(`/api/grammar${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    cache: 'no-store',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000),
    ...(body === undefined
      ? {}
      : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new ApiError(response.status, 'Grammar studio unavailable');
  return response.json();
}
const text = (v: unknown): v is string => typeof v === 'string';
const integer = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const invalid = () => new ApiError(502, 'Dữ liệu studio chưa hợp lệ.');
function base(q: { id: string; patternId: string; revision: number } | null, id: string) {
  return !!q && text(q.id) && !!q.id && q.patternId === id && integer(q.revision);
}
export async function loadGrammarStudio(id: string, signal?: AbortSignal) {
  const data = await studioRequest<GrammarStudio>(
    `/patterns/${encodeURIComponent(id)}/studio`,
    signal
  );
  if (
    !data ||
    data.patternId !== id ||
    !['absent', 'stale', 'ready'].includes(data.availability) ||
    !integer(data.revision)
  )
    throw invalid();
  if (data.availability === 'ready') {
    const b = data.blueprint,
      roles = ['keyword', 'noun', 'aux', 'subject', 'verb', 'complement'];
    if (
      !b ||
      !Array.isArray(b.formulaTokens) ||
      !b.formulaTokens.length ||
      b.formulaTokens.some(t => !t || !text(t.text) || !roles.includes(t.role)) ||
      !text(b.anchorExampleId) ||
      !Array.isArray(b.anchorSpans) ||
      !Array.isArray(b.bulletRules) ||
      b.bulletRules.some(r => !text(r)) ||
      !Array.isArray(b.mistakes) ||
      b.mistakes.some(m => !m || !text(m.wrong) || !text(m.right) || !text(m.reasonVi)) ||
      !b.exampleHighlights ||
      typeof b.exampleHighlights !== 'object'
    )
      throw invalid();
    const q = b.quickCheck;
    if (
      q &&
      (!text(q.promptVi) ||
        !text(q.explanationVi) ||
        !Array.isArray(q.options) ||
        q.options.length < 2 ||
        q.options.some(x => !text(x)) ||
        !integer(q.correctIndex) ||
        q.correctIndex >= q.options.length)
    )
      throw invalid();
  }
  return data;
}
export async function loadGrammarCloze(id: string, signal?: AbortSignal) {
  const data = await studioRequest<GrammarCloze[]>(
    `/patterns/${encodeURIComponent(id)}/cloze`,
    signal
  );
  if (!Array.isArray(data) || data.some(q => !base(q, id) || !text(q.before) || !text(q.after)))
    throw invalid();
  return data;
}
export async function loadGrammarErrors(id: string, signal?: AbortSignal) {
  const data = await studioRequest<GrammarErrorSpot[]>(
    `/patterns/${encodeURIComponent(id)}/error-spots`,
    signal
  );
  if (
    !Array.isArray(data) ||
    data.some(
      q =>
        !base(q, id) ||
        !Array.isArray(q.tokens) ||
        !q.tokens.length ||
        q.tokens.some(t => !text(t)) ||
        !Array.isArray(q.correctionOptions) ||
        q.correctionOptions.length !== 3 ||
        new Set(q.correctionOptions.map(o => o.index)).size !== 3 ||
        q.correctionOptions.some(o => !integer(o.index) || o.index > 2 || !text(o.text))
    )
  )
    throw invalid();
  return data;
}
export async function checkGrammarCloze(q: GrammarCloze, answer: string, signal?: AbortSignal) {
  if (!answer.trim()) throw Error('Empty answer');
  const r = await studioRequest<GrammarClozeResult>(
    `/mcq/${encodeURIComponent(q.id)}/check-cloze`,
    signal,
    {
      revision: q.revision,
      answer,
    }
  );
  if (!r || typeof r.correct !== 'boolean' || !text(r.referenceAnswer) || !text(r.explanationVi))
    throw invalid();
  return r;
}
export async function checkGrammarError(
  q: GrammarErrorSpot,
  bounds: [number, number],
  selectedIndex: number,
  signal?: AbortSignal
) {
  if (
    !bounds.every(integer) ||
    bounds[0] >= bounds[1] ||
    bounds[1] > q.tokens.length ||
    !q.correctionOptions.some(o => o.index === selectedIndex)
  )
    throw Error('Invalid repair');
  const r = await studioRequest<GrammarErrorResult>(
    `/error-spots/${encodeURIComponent(q.id)}/check`,
    signal,
    {
      revision: q.revision,
      errorTokenStart: bounds[0],
      errorTokenEnd: bounds[1],
      selectedIndex,
    }
  );
  if (
    !r ||
    typeof r.correct !== 'boolean' ||
    !integer(r.correctTokenStart) ||
    !integer(r.correctTokenEnd) ||
    r.correctTokenStart >= r.correctTokenEnd ||
    r.correctTokenEnd > q.tokens.length ||
    !q.correctionOptions.some(o => o.index === r.correctIndex) ||
    !text(r.correctedSentence) ||
    !text(r.explanationVi) ||
    r.correct !==
      (bounds[0] === r.correctTokenStart &&
        bounds[1] === r.correctTokenEnd &&
        selectedIndex === r.correctIndex)
  )
    throw invalid();
  return r;
}
export type BookMode = 'mixed' | 'weak' | 'trap';
export type Review =
  | { mode: 'full' | 'quick' }
  | { mode: 'drill'; patternIds: string[] }
  | { mode: BookMode; count: number; trap?: string };
export type BossStatus = {
  lessons: Record<string, { passed: boolean; bestPercent: number; weakPatternCount: number }>;
  weakPatternCount: number;
  traps: string[];
};
export type Diagnosis = {
  id: string;
  kind: BossItem['kind'];
  lessonId: string;
  lessonSlug: string;
  patternId: string;
  patternSlug: string;
  patternName: string;
  userAnswerDisplay: string;
  correctAnswerDisplay: string;
  referenceSentence: string;
  trap: string;
  explanationVi: string;
  correct: boolean;
};
export function reviewId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0')
  ).join('');
}
async function reviewRequest<T>(
  route: string,
  signal: AbortSignal,
  signed: boolean,
  body?: unknown
): Promise<T> {
  const path = '/api/grammar' + route;
  const init: RequestInit = {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    method: body ? 'POST' : 'GET',
    ...(body
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  };
  const response = await (signed ? auth.fetch(path, init) : fetch(apiUrl + path, init));
  if (!response.ok) throw new ApiError(response.status, 'Review unavailable');
  return response.json();
}
export async function loadBossStatus(book: string, signal: AbortSignal) {
  const data = await reviewRequest<BossStatus>(
    '/me/boss-status?book=' + encodeURIComponent(book),
    signal,
    true
  );
  if (
    !data?.lessons ||
    !Array.isArray(data.traps) ||
    !integer(data.weakPatternCount) ||
    Object.values(data.lessons).some(
      l =>
        typeof l.passed !== 'boolean' ||
        !Number.isFinite(l.bestPercent) ||
        l.bestPercent < 0 ||
        l.bestPercent > 100 ||
        !integer(l.weakPatternCount)
    )
  )
    throw invalid();
  return data;
}
const routeFor = (id: string, book: boolean) =>
  book
    ? '/books/' + encodeURIComponent(id) + '/review-quiz'
    : '/lessons/' + encodeURIComponent(id) + '/boss-quiz';
export async function loadBossQuiz(key: string, signal: AbortSignal) {
  const {
    id,
    signed,
    review,
    attemptSeed,
  }: { id: string; signed: boolean; review: Review; attemptSeed: string } = JSON.parse(key);
  const book = 'count' in review;
  const route = routeFor(id, book);
  const q = await reviewRequest<BossQuiz>(
    book
      ? route
      : review.mode === 'drill'
        ? '/lessons/' + encodeURIComponent(id) + '/weak-drill'
        : route + '?mode=' + review.mode + '&attemptSeed=' + attemptSeed,
    signal,
    signed,
    book
      ? { ...review, attemptSeed }
      : review.mode === 'drill'
        ? { patternIds: review.patternIds, attemptSeed }
        : undefined
  );
  if (
    !q ||
    q.lessonId !== id ||
    typeof q.available !== 'boolean' ||
    !q.coverage ||
    !Array.isArray(q.items)
  )
    throw invalid();
  if (!q.available) return q;
  if (
    q.mode !== review.mode ||
    !q.version ||
    !q.reviewSessionId ||
    !q.items.length ||
    new Set(q.items.map(i => i.id)).size !== q.items.length ||
    q.items.some(
      i => !i.id || !i.question || !['mcq', 'cloze', 'tiles', 'error_spot'].includes(i.kind)
    )
  )
    throw invalid();
  for (const item of q.items) {
    const data = item.question;
    if (!data.id || !integer(data.revision)) throw invalid();
    if (item.kind === 'tiles') {
      const ts = item.question.tokens;
      if (
        !text(item.question.promptVi) ||
        !Array.isArray(ts) ||
        !ts.length ||
        ts.some(t => !t.id || !text(t.text)) ||
        new Set(ts.map(t => t.id)).size !== ts.length
      )
        throw invalid();
    } else if (item.kind === 'error_spot') {
      if (!item.question.tokens?.length || !item.question.correctionOptions?.length)
        throw invalid();
    } else if (
      !text(item.question.before) ||
      !text(item.question.after) ||
      (item.kind === 'mcq' && item.question.options?.length !== 4)
    )
      throw invalid();
  }
  return q;
}
export async function checkBossQuiz(
  id: string,
  version: string,
  answers: BossAnswer[],
  signal: AbortSignal,
  meta: { requestId: string; reviewSessionId: string; durationMs: number },
  book: boolean,
  signed: boolean
) {
  const r = await reviewRequest<BossResult>(routeFor(id, book) + '/check', signal, signed, {
    version,
    answers,
    ...meta,
  });
  const rows = new Map(r.items.map(i => [i.id, i]));
  if (
    r.lessonId !== id ||
    r.version !== version ||
    r.complete !== true ||
    r.total !== answers.length ||
    !r.total ||
    rows.size !== r.total ||
    r.items.length !== r.total ||
    answers.some(a => !rows.has(a.id)) ||
    r.items.some(
      i =>
        typeof i.correct !== 'boolean' ||
        !i.patternId ||
        !i.patternName ||
        !text(i.correctAnswerDisplay) ||
        !text(i.userAnswerDisplay) ||
        !text(i.explanationVi)
    ) ||
    r.correct !== r.items.filter(i => i.correct).length ||
    r.passed !== r.correct / r.total >= 0.8 ||
    !integer(r.pointsAwarded) ||
    typeof r.crownAwarded !== 'boolean'
  )
    throw invalid();
  function verify<T extends { correct: number; total: number }>(
    groups: T[],
    key: (g: T) => string,
    field: 'patternId' | 'lessonId' | 'trap'
  ) {
    if (
      !Array.isArray(groups) ||
      new Set(groups.map(key)).size !== groups.length ||
      groups.reduce((s, g) => s + g.total, 0) !== r.total
    )
      throw invalid();
    for (const g of groups) {
      const items = r.items.filter(i => i[field] === key(g));
      if (
        !items.length ||
        items.length !== g.total ||
        items.filter(i => i.correct).length !== g.correct
      )
        throw invalid();
    }
  }
  verify(r.byPattern, g => g.patternId, 'patternId');
  verify(r.byLesson, g => g.lessonId, 'lessonId');
  verify(r.byTrap, g => g.trap, 'trap');
  return { ...r, items: answers.map(a => rows.get(a.id)!) };
}
