const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
function load(file, privateFetch = () => { throw new Error('unexpected private request'); }, publicFetch = () => { throw new Error('unexpected public request'); }) {
  const filename = path.join(__dirname, '../lib/', file);
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, AbortController, AbortSignal, URL, URLSearchParams, fetch: publicFetch,
    require: name => { if (['./learning-levels', './book-progress', './grammar-progress'].includes(name)) return load(name.slice(2) + '.ts'); if (name === './answer-session') return load('answer-session.ts'); if (name === './http-client') return load('http-client.ts', privateFetch, publicFetch); if (name === './auth') return { apiUrl: 'https://api.example.test', auth: { fetch: privateFetch } }; if (name === './vocabulary-api') return { ApiError }; throw new Error(`Unexpected dependency ${name}`); },
  }, { filename });
  return exports;
}
test('session percentages distinguish partial vocabulary and listening positions from completion', () => {
  const { sessionPercent, listeningPosition } = load('roadmap-curriculum.ts');
  assert.equal(sessionPercent(1, 42), 2);
  assert.equal(sessionPercent(999, 1000), 99);
  assert.equal(sessionPercent(42, 42), 100);
  assert.equal(sessionPercent(43, 42), undefined);
  const lesson = { id: 'a', contentVersion: 'v2', segmentCount: 3 };
  const detail = { ...lesson, segments: ['first', 'second', 'last'].map(id => ({ id })) };
  const saved = { lessonId: 'a', contentVersion: 'v2', segmentId: 'last', completed: false };
  assert.equal(listeningPosition(lesson, null).percent, 0);
  assert.equal(listeningPosition(lesson, saved, detail).percent, 67);
  assert.equal(listeningPosition(lesson, saved, detail).sentence, 3);
  assert.equal(listeningPosition(lesson, { ...saved, completed: true }).percent, 100);
  assert.equal(listeningPosition(lesson, { ...saved, contentVersion: 'v1', completed: true }), undefined);
  assert.equal(listeningPosition(lesson, { ...saved, segmentId: 'removed' }, detail), undefined);
});

function attempt(revision = 0) { return { id: 'ATTEMPT', status: 'IN_PROGRESS', revision, targetScore: 750, targetDays: 90, dailyMinutes: 30, startedAt: '2026-12-09T00:00:00Z', expiresAt: '2026-12-09T00:10:00Z', serverNow: '2026-12-09T00:00:00Z', questions: ['Q1', 'Q2'].map(id => ({ id, part: 5, skillTag: 'test_skill', difficulty: 0, prompt: 'Synthetic test only', options: [{ key: 'A', text: 'A' }, { key: 'B', text: 'B' }] })), answers: [] }; }
const result = { attemptId: 'ATTEMPT', status: 'COMPLETED', revision: 2, officialScore: false };
const tick = () => new Promise(setImmediate);
function deferred() { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; }
function engine(transport) { let sequence = 0; return load('diagnostic-session.ts').createDiagnosticSession(attempt(), transport, () => `uuid-${++sequence}`); }

test('autosave serializes edits made while an earlier request is in flight', async () => {
  const first = deferred(); const calls = [];
  const session = engine({ save: async (id, input) => { calls.push(input); if (calls.length === 1) await first.promise; return attempt(calls.length); }, submit: async () => result });
  session.select({ questionId: 'Q1', selectedKey: 'A', durationMs: 1000 });
  session.select({ questionId: 'Q2', selectedKey: 'B', durationMs: 2000 });
  assert.equal(calls.length, 1);
  first.resolve(); await session.save();
  assert.equal(calls.length, 2); assert.equal(calls[0].expectedRevision, 0); assert.equal(calls[1].expectedRevision, 1);
  assert.equal(session.getState().answers.length, 2); assert.equal(session.getState().dirtyCount, 0);
  session.dispose();
});

test('lost autosave response retries the exact immutable batch before later edits', async () => {
  const calls = [];
  const session = engine({ save: async (id, input) => { calls.push(JSON.stringify(input)); if (calls.length === 1) throw new Error('response lost'); return attempt(calls.length === 2 ? 1 : 2); }, submit: async () => result });
  session.select({ questionId: 'Q1', selectedKey: 'A', durationMs: 1000 }); await tick();
  assert.equal(session.getState().error, 'network');
  session.select({ questionId: 'Q1', selectedKey: 'B', durationMs: 2000 });
  await session.save();
  assert.equal(calls.length, 3); assert.equal(calls[0], calls[1]);
  assert.equal(JSON.parse(calls[2]).answers[0].selectedKey, 'B'); assert.equal(JSON.parse(calls[2]).expectedRevision, 1);
  assert.equal(session.getState().answers[0].selectedKey, 'B'); session.dispose();
});

test('submit waits for autosave and repeated submit does not create another request', async () => {
  const first = deferred(); const submits = [];
  const session = engine({ save: async () => { await first.promise; return attempt(1); }, submit: async (id, input) => { submits.push(input); return result; } });
  session.select({ questionId: 'Q1', selectedKey: 'A' });
  const pending = session.submit(false); assert.equal(submits.length, 0);
  first.resolve(); assert.equal(await pending, result);
  assert.equal(submits.length, 1); assert.equal(submits[0].expectedRevision, 1); assert.equal(submits[0].answers.length, 0);
  assert.equal(await session.submit(false), result); assert.equal(submits.length, 1); session.dispose();
});

test('expiry stops queued autosaves and finalizes only already stored answers', async () => {
  const first = deferred(); const saves = []; const submits = [];
  const session = engine({ save: async (id, input) => { saves.push(input); await first.promise; return attempt(1); }, submit: async (id, input) => { submits.push(input); return result; } });
  session.select({ questionId: 'Q1', selectedKey: 'A' });
  session.select({ questionId: 'Q2', selectedKey: 'B' });
  const pending = session.submit(true); first.resolve(); await pending;
  assert.equal(saves.length, 1); assert.equal(saves[0].answers[0].questionId, 'Q1');
  assert.equal(submits[0].answers.length, 0); assert.equal(submits[0].expectedRevision, 1); session.dispose();
});

test('stale revision blocks automatic writes and requires a reload', async () => {
  let saves = 0;
  const session = engine({ save: async () => { saves++; throw new ApiError(409, 'stale'); }, submit: async () => { throw new Error('must not submit'); } });
  session.select({ questionId: 'Q1', selectedKey: 'A' }); await tick();
  assert.equal(session.getState().error, 'conflict');
  session.select({ questionId: 'Q2', selectedKey: 'B' });
  await assert.rejects(session.save()); await assert.rejects(session.submit(false));
  assert.equal(saves, 1); assert.equal(session.getState().answers.length, 1); session.dispose();
});

test('lost submit response keeps the exact submit command for retry', async () => {
  const calls = [];
  const session = engine({ save: async () => attempt(1), submit: async (id, input) => { calls.push(JSON.stringify(input)); if (calls.length === 1) throw new Error('response lost'); return result; } });
  await assert.rejects(session.submit(false)); assert.equal(session.getState().pendingSubmit, true);
  assert.equal(await session.submit(true), result); assert.equal(calls[0], calls[1]); session.dispose();
});

test('invalid answer keys are rejected and dispose aborts in-flight transport', async () => {
  const first = deferred(); let signal;
  const session = engine({ save: async (id, input, value) => { signal = value; await first.promise; return attempt(1); }, submit: async () => result });
  assert.throws(() => session.select({ questionId: 'Q1', selectedKey: 'Z' }));
  assert.throws(() => session.select({ questionId: 'OTHER', selectedKey: 'A' }));
  session.select({ questionId: 'Q1', selectedKey: 'A' }); session.dispose(); assert.equal(signal.aborted, true); first.resolve(); await tick();
});

test('only availability uses public transport; answers and admin operations require JWT', async () => {
  const calls = [];
  const client = load('assessment-api.ts', async (url, init) => { calls.push({ url, init, private: true }); return { ok: true, status: 200, json: async () => attempt() }; }, async (url, init) => { calls.push({ url, init, private: false }); return { ok: true, status: 200, json: async () => ({ ready: false }) }; });
  const signal = new AbortController().signal;
  await client.loadDiagnosticAvailability(signal); await client.loadCurrentDiagnostic(signal); await client.loadAdminQuestions(signal, 0, 2, 'test');
  assert.equal(calls[0].private, false); assert.equal(calls[0].url, 'https://api.example.test/api/assessment/diagnostic/availability');
  assert.equal(calls[1].private, true); assert.equal(calls[2].private, true); assert.match(calls[2].url, /part=2/);
});

test('roadmap hides legacy review tasks while keeping lessons', async () => {
  const lesson = { taskType: 'VOCAB_UNIT', targetRef: '/tu-vung/a1/' };
  const tasks = [lesson, { taskType: 'VOCAB_FSRS', targetRef: '/on-tap/' }, { targetRef: '/on-tap' }];
  const client = load('assessment-api.ts', async () => ({ ok: true, json: async () => ({ tasks }) }));
  const roadmap = await client.loadCurrentRoadmap(new AbortController().signal);
  assert.deepEqual(roadmap.tasks, [lesson]);
});

test('roadmap links cannot escape the app or point to unrelated actions', () => {
  const { safeRoadmapHref } = load('assessment-api.ts');
  assert.equal(safeRoadmapHref('/tu-vung/a1/?unit=office'), '/tu-vung/a1/?unit=office');
  assert.equal(safeRoadmapHref('/ngu-phap/a1/?lesson=a1-lesson'), '/ngu-phap/a1/?lesson=a1-lesson');
  for (const ref of ['https://evil.test', '//evil.test/x', '/admin', '/tai-khoan/', '/on-tap/', '/on-tap/../../admin', '/\\evil.test']) assert.equal(safeRoadmapHref(ref), null);
});

function question() { return { sourceKey: 'synthetic_test_only', part: 5, skillTag: 'test_skill', difficulty: 0, prompt: 'Synthetic test fixture', options: ['A', 'B', 'C', 'D'].map(key => ({ key, text: key })), correctKey: 'A', explanationVi: 'Test only', active: false, mediaReviewed: false }; }

test('inactive drafts can lack media but enabled listening requires reviewed media and rights', () => {
  const { validateQuestionDraft } = load('question-authoring.ts');
  assert.equal(validateQuestionDraft(question()).active, false);
  assert.throws(() => validateQuestionDraft({ ...question(), active: true }), /sourceUrl/);
  const active = { ...question(), part: 1, active: true, sourceUrl: 'https://example.test/source', rightsNote: 'Synthetic fixture only', audioUrl: 'https://example.test/audio.mp3', imageUrl: 'https://example.test/image.png', mediaReviewed: true };
  assert.equal(validateQuestionDraft(active).part, 1);
  assert.throws(() => validateQuestionDraft({ ...active, mediaReviewed: false }), /mediaReviewed/);
  assert.throws(() => validateQuestionDraft({ ...active, audioUrl: '' }), /audioUrl/);
});

test('Part 2 requires exactly ABC and passage is mandatory for enabled Parts 6/7', () => {
  const { validateQuestionDraft } = load('question-authoring.ts');
  const second = { ...question(), part: 2, options: ['A', 'B', 'C'].map(key => ({ key, text: '' })) };
  assert.equal(validateQuestionDraft(second).options.length, 3);
  assert.throws(() => validateQuestionDraft({ ...second, options: question().options }), /options/);
  assert.throws(() => validateQuestionDraft({ ...question(), part: 7, active: true, sourceUrl: 'https://example.test/source', rightsNote: 'test' }), /passage/);
});

test('imports reject duplicate keys or invalid questions with a zero-based index before any write', () => {
  const { parseQuestionImport } = load('question-authoring.ts');
  assert.equal(parseQuestionImport(JSON.stringify({ questions: [question()] })).length, 1);
  assert.throws(() => parseQuestionImport(JSON.stringify([question(), question()])), error => error.index === 1);
  assert.throws(() => parseQuestionImport(JSON.stringify([question(), { ...question(), sourceKey: 'second', correctKey: 'Z' }])), error => error.index === 1 && error.field === 'correctKey');
  assert.throws(() => parseQuestionImport('{invalid'));
  assert.throws(() => parseQuestionImport('[]'));
});

test('authoring strips server fields, keeps expectedVersion and rejects non-HTTPS media', () => {
  const { editableQuestion, validateQuestionDraft } = load('question-authoring.ts');
  const draft = editableQuestion({ ...question(), id: 'ID', version: 3, createdAt: 'now', updatedAt: 'now' });
  assert.equal(draft.expectedVersion, 3); assert.equal('id' in draft, false); assert.equal('version' in draft, false);
  for (const imageUrl of ['javascript:alert(1)', 'data:image/svg+xml,test', '//example.test/image', 'http://example.test/image']) assert.throws(() => validateQuestionDraft({ ...question(), imageUrl }), /imageUrl/);
});

test('diagnostic selection never trusts client correctness or score fields', async () => {
  const saves = [];
  const session = engine({ save: async (id, input) => { saves.push(input); return attempt(1); }, submit: async () => result });
  assert.throws(() => session.select({ questionId: 'Q1', selectedKey: 'A', durationMs: -1 }), /Invalid duration/);
  session.select({ questionId: 'Q1', selectedKey: 'A', durationMs: 1000, isCorrect: true, score: 990 });
  await session.save();
  assert.equal(JSON.stringify(saves[0].answers[0]), JSON.stringify({ questionId: 'Q1', selectedKey: 'A', durationMs: 1000 }));
  session.dispose();
});

test('learning path uses real book routes, collection-specific audio, validated progress and the shared advanced stage', () => {
  const { buildCurriculum, suggestedStage } = load('roadmap-curriculum.ts');
  const books = ['a1', 'a2', 'b1', 'b2', 'c1'].map(slug => ({ id: slug, slug: 'toeic-' + slug, wordCount: 20, topicCount: 2 }));
  const collections = [{ code: 'TOEIC', books }, { code: 'IELTS', books: [{ ...books[0], slug: 'ielts-a1', wordCount: 11 }] }];
  const audio = ['toeic-a1', 'ielts-a1', 'toeic-c1'].map(bookSlug => ({ bookSlug, segmentCount: 1 }));
  const videos = [{ level: 'B1' }];
  const path = buildCurriculum('TOEIC', collections, [{ slug: 'c1', lessonCount: 2 }], audio, videos);
  assert.equal(path.length, 5);
  assert.equal(path[4].slug, 'c1-c2');
  assert.equal(path[4].rules.slug, 'c1');
  assert.equal(path[4].audio.length, 1);
  assert.equal(path[4].videos.length, 0);
  assert.equal(path[2].videos.length, 1);
  const ielts = buildCurriculum('IELTS', collections, undefined, audio);
  assert.equal(ielts[0].book.wordCount, 11);
  assert.equal(ielts[0].audio.length, 1);
  assert.equal(ielts[1].book, undefined);
  for (const [score, expected] of [[0,0],[349,0],[350,1],[550,2],[750,3],[900,4],[970,4]]) {
    assert.equal(suggestedStage(path, score), path[expected]);
  }
  const totals = [{ bookId: 'a2', bookSlug: 'toeic-a2', wordCount: 20, topicCount: 2, knownCount: 4, completedTopicCount: 0, flaggedCount: 0 }];
  assert.equal(suggestedStage(buildCurriculum('TOEIC', collections, [], [], [], totals)).slug, 'a2');
  totals[0].wordCount++;
  assert.equal(suggestedStage(buildCurriculum('TOEIC', collections, [], [], [], totals)).slug, 'a1');
  assert.equal(suggestedStage(buildCurriculum('IELTS')), undefined);
});

test('study sessions keep syllabus order, include each open lesson once and match audio by unit identity', () => {
  const { studySessions } = load('roadmap-curriculum.ts');
  const units = [2,1,3].map(position => ({ id: String(position), position, wordCount: 8 }));
  const rules = [5,2,3,4,1,6].map(position => ({ position, available: position !== 3 }));
  const sessions = studySessions(units, rules, [{ id: '2' }], [{ unitId: '2', knownCount: 9, wordCount: 8 }]);
  assert.equal(sessions.map(s => s.unit.id).join(), '1,2,3');
  assert.equal(sessions.flatMap(s => s.lessons.map(l => l.position)).join(), '1,2,4,5,6');
  assert.equal(sessions[1].audio.id, '2');
  assert.equal(sessions[1].known, undefined);
  assert.equal(sessions[0].audio, undefined);
  assert.equal(studySessions([], rules, []).length, 0);
});

test('listening counts fetch every page and reject stalled catalogues', async () => {
  const { collectPages } = load('roadmap-curriculum.ts');
  const data = await collectPages(async page => ({ page, items: [{ id: String(page) }], total: 3 }));
  assert.equal(data.length, 3);
  await assert.rejects(collectPages(async page => ({ page, items: [{ id: 'same' }], total: 2 })), /Incomplete/);
});

test('only current Premium entitlements open paid sessions, without restricting free stages', () => {
  const { sessionAccess } = load('roadmap-curriculum.ts');
  const now = Date.parse('2026-12-15T00:00:00Z');
  const future = '2026-12-16T00:00:00Z';
  const paid = { book: { premium: true } };
  const free = { book: { premium: false }, rules: { premium: false } };
  const guest = { entitlement: null, loading: false, error: false };
  assert.equal(sessionAccess(free, guest, now), 'free');
  assert.equal(sessionAccess(free, { ...guest, error: true }, now), 'free');
  assert.equal(sessionAccess(paid, guest, now), 'locked');
  assert.equal(sessionAccess({ ...free, rules: { premium: true } }, guest, now), 'locked');
  assert.equal(sessionAccess(paid, { ...guest, entitlement: { tier: 'FREE' } }, now), 'locked');
  for (const tier of ['PRO', 'INTENSIVE']) {
    const active = { ...guest, entitlement: { tier, activeUntil: future } };
    assert.equal(sessionAccess(paid, active, now), 'premium');
    assert.equal(sessionAccess(paid, active, Date.parse(future)), 'locked');
    assert.equal(sessionAccess(paid, { ...active, loading: true }, now), 'checking');
    assert.equal(sessionAccess(paid, { ...active, error: true }, now), 'error');
  }
});
