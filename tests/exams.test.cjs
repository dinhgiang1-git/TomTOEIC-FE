const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
function load(file, fetch = () => { throw new Error('unexpected transport'); }) {
  const filename = path.join(__dirname, '..', file);
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, AbortController, AbortSignal, URL, URLSearchParams,
    require: name => {
      if (name === './auth') return { apiUrl: 'https://api.example.test', auth: { fetch } };
      if (name === './http-client') return load('lib/http-client.ts', fetch);
      if (name === './vocabulary-api') return { ApiError };
      if (name === './assessment-api') return load('lib/assessment-api.ts', fetch);
      if (name === 'react') return require('react');
      throw new Error(`Unexpected dependency ${name}`);
    },
  }, { filename }); return exports;
}
const question = (questionNumber, part = 5) => ({ questionNumber, skillTag: 'synthetic_only', prompt: 'Synthetic fixture only', options: (part === 2 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D']).map(key => ({ key, text: part <= 2 ? '' : key })), correctKey: 'A', explanationVi: 'Fixture only' });
const group = (part = 5, position = 0, questions = [question(1, part)]) => ({ sourceKey: `p${part}_${position}`, part, position, questions });
const draft = () => ({ slug: 'synthetic-only', title: 'Synthetic test fixture', testType: 'MINI_TEST', durationMinutes: 10, isPremium: false, published: false, mediaReviewed: false, groups: [] });
function published() { return { ...draft(), published: true, sourceUrl: 'https://example.test/source', rightsNote: 'Synthetic test only', groups: [group()] }; }
function full() {
  const sizes = [0, 1, 1, 3, 3, 1, 4, 6]; const counts = [0, 6, 25, 39, 30, 30, 16, 54]; let number = 1; const groups = [];
  for (let part = 1; part <= 7; part++) for (let position = 0; position < counts[part] / sizes[part]; position++) groups.push({ ...group(part, position, Array.from({ length: sizes[part] }, () => question(number++, part))), ...(part <= 4 ? { audioUrl: 'https://example.test/audio.mp3' } : {}), ...(part === 1 ? { imageUrl: 'https://example.test/image.png' } : {}), ...(part >= 6 ? { passage: 'Synthetic passage fixture only' } : {}) });
  return { ...published(), testType: 'FULL_TEST', durationMinutes: 120, mediaReviewed: true, groups };
}

test('all exam catalog/history/current/review requests use JWT and GET never starts an attempt', async () => {
  const calls = []; const client = load('lib/exam-api.ts', async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => ({ items: [], attempt: null }) }; });
  const signal = new AbortController().signal;
  await client.loadExamCatalog(signal); await client.loadExamHistory(signal); await client.loadCurrentExam('mini test', signal); await client.loadExamReview('ATTEMPT', true, signal);
  assert.equal(calls.length, 4); assert.ok(calls.every(call => call.init.method === 'GET'));
  assert.equal(calls[2].url, '/api/exams/current?slug=mini%20test');
  assert.equal(calls[3].url, '/api/exams/attempts/ATTEMPT/review?incorrectOnly=true');
});

test('start sends only UUID and premium rejection remains a 403', async () => {
  const calls = []; const client = load('lib/exam-api.ts', async (url, init) => { calls.push({ url, init }); return { ok: false, status: 403, json: async () => ({ detail: 'Locked' }) }; });
  await assert.rejects(client.startExam('premium', 'same-uuid', new AbortController().signal), error => error.status === 403);
  assert.equal(calls[0].init.body, JSON.stringify({ requestId: 'same-uuid' }));
});

test('flattening preserves real group identity and question numbers without mutating snapshot', () => {
  const { flattenExamAttempt } = load('lib/exam-api.ts');
  const original = { groups: [{ id: 'G7', part: 7, questions: [{ id: 'Q2', questionNumber: 2 }] }, { id: 'G5', part: 5, questions: [{ id: 'Q1', questionNumber: 1 }] }], answers: [] };
  const result = flattenExamAttempt(original);
  assert.equal(result.questions.map(item => item.id).join(','), 'Q1,Q2'); assert.equal(result.questions[1].groupId, 'G7'); assert.equal(original.groups[0].questions[0].id, 'Q2');
});

test('generic answer engine preserves flagged when an answer changes and can explicitly clear it', async () => {
  const { createAnswerSession } = load('lib/answer-session.ts'); const calls = [];
  const initial = { id: 'ATTEMPT', revision: 0, questions: [{ id: 'Q1', options: [{ key: 'A' }, { key: 'B' }] }], answers: [] };
  const session = createAnswerSession(initial, { save: async (id, input) => { calls.push(input); return { ...initial, revision: calls.length }; }, submit: async () => ({ status: 'SUBMITTED' }) }, () => 'uuid');
  session.select({ questionId: 'Q1', selectedKey: null, flagged: true }); await session.save();
  session.select({ questionId: 'Q1', selectedKey: 'B', durationMs: 1500 }); await session.save();
  assert.equal(calls[1].answers[0].flagged, true); assert.equal(calls[1].answers[0].selectedKey, 'B');
  session.select({ questionId: 'Q1', selectedKey: 'B', flagged: false }); await session.save();
  assert.equal(calls[2].answers[0].flagged, false); assert.equal(calls[2].answers[0].durationMs, 1500); session.dispose();
});

test('absent section estimates stay blank rather than becoming zero or a fabricated total', () => {
  const { examEstimatedScore } = load('lib/exam-api.ts');
  assert.equal(examEstimatedScore(null), '—'); assert.equal(examEstimatedScore(undefined), '—'); assert.equal(examEstimatedScore(250), '250');
});

test('deadline uses server timestamps and elapsed monotonic time, including expiry and invalid data', () => {
  const { remainingServerSeconds, reconciledElapsedMs } = load('components/study/use-server-deadline.ts');
  assert.equal(remainingServerSeconds('2026-12-09T00:10:00Z', '2026-12-09T00:00:00Z'), 600);
  assert.equal(remainingServerSeconds('2026-12-09T00:10:00Z', '2026-12-09T00:00:00Z', 1500), 599);
  assert.equal(remainingServerSeconds('2026-12-09T00:10:00Z', '2026-12-09T00:00:00Z', 600001), 0);
  assert.equal(remainingServerSeconds('invalid', '2026-12-09T00:00:00Z'), 0);
  assert.equal(reconciledElapsedMs(1000, 60000), 60000);
  assert.equal(reconciledElapsedMs(5000, -2000), 5000);
});

test('CMS permits a genuinely empty draft and rejects malformed included groups', () => {
  const { validateExamDraft } = load('lib/exam-authoring.ts');
  assert.equal(validateExamDraft(draft()).groups.length, 0);
  assert.throws(() => validateExamDraft({ ...draft(), groups: [group(5, 0, [])] }), /questions/);
  assert.throws(() => validateExamDraft({ ...draft(), groups: [{ ...group(), questions: [{ ...question(1), options: [] }] }] }), /options/);
});

test('published tests require continuous numbering, rights and Part-specific materials', () => {
  const { validateExamDraft } = load('lib/exam-authoring.ts');
  assert.equal(validateExamDraft(published()).published, true);
  assert.throws(() => validateExamDraft({ ...published(), rightsNote: '' }), /rightsNote/);
  assert.throws(() => validateExamDraft({ ...published(), groups: [group(5, 0, [question(2)])] }), /continuous/);
  assert.throws(() => validateExamDraft({ ...published(), groups: [group(1)] }), /reviewedAudio/);
  assert.throws(() => validateExamDraft({ ...published(), groups: [group(7)] }), /passage/);
});

test('FULL200 validation checks distribution, duration and group sizes', () => {
  const { validateExamDraft } = load('lib/exam-authoring.ts');
  const valid = full(); assert.equal(validateExamDraft(valid).groups.reduce((sum, item) => sum + item.questions.length, 0), 200);
  assert.throws(() => validateExamDraft({ ...valid, durationMinutes: 119 }), /FULL_TEST/);
  const changed = structuredClone(valid); changed.groups[0].questions.push(changed.groups[1].questions[0]); changed.groups.splice(1, 1);
  assert.throws(() => validateExamDraft(changed), /fullTestGroupSize/);
  const wrong = structuredClone(valid); wrong.groups[0].part = 2;
  assert.throws(() => validateExamDraft(wrong));
});

test('CMS rejects duplicate group identities, duplicate numbers and multi-Part drill publication', () => {
  const { validateExamDraft } = load('lib/exam-authoring.ts');
  assert.throws(() => validateExamDraft({ ...draft(), groups: [group(), group()] }), /sourceKey/);
  assert.throws(() => validateExamDraft({ ...draft(), groups: [group(), { ...group(5, 1), questions: [question(1)] }] }), /questionNumber/);
  assert.throws(() => validateExamDraft({ ...published(), testType: 'PART_DRILL', groups: [group(), { ...group(7, 0, [question(2, 7)]), passage: 'Synthetic fixture' }] }), /partCount/);
});

test('aggregate import strips server IDs while preserving source keys and expected version', () => {
  const { parseExamImport, editableExam } = load('lib/exam-authoring.ts');
  const raw = { ...published(), id: 'SERVER', version: 4, expectedVersion: 4, groups: [{ ...group(), id: 'GROUP', questions: [{ ...question(1), id: 'QUESTION' }] }] };
  const parsed = parseExamImport(JSON.stringify(raw));
  assert.equal('id' in parsed, false); assert.equal('id' in parsed.groups[0], false); assert.equal('id' in parsed.groups[0].questions[0], false); assert.equal(parsed.expectedVersion, 4); assert.equal(parsed.groups[0].sourceKey, 'p5_0');
  assert.equal(editableExam(raw).expectedVersion, 4);
  assert.throws(() => parseExamImport('[]'));
  assert.throws(() => parseExamImport(JSON.stringify({ ...draft(), sourceUrl: 'javascript:alert(1)' })), /sourceUrl/);
});

test('FULL_TEST numbering follows Part/group order, not merely a global 1..200 set', () => {
  const { validateExamDraft } = load('lib/exam-authoring.ts');
  const value = full();
  value.groups[0].questions[0].questionNumber = 200;
  value.groups.at(-1).questions.at(-1).questionNumber = 1;
  assert.throws(() => validateExamDraft(value), /FULL_TEST.numbering/);
  const reordered = full(); reordered.groups.reverse(); reordered.groups.forEach(group => group.questions.reverse());
  const normalized = validateExamDraft(reordered);
  assert.equal(normalized.groups[0].questions[0].questionNumber, 1);
  assert.equal(normalized.groups.at(-1).questions.at(-1).questionNumber, 200);
});
