const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm'); const ts = require('typescript');
class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
function load(file, fetch = () => { throw new Error('Unexpected transport'); }) {
  const exports = {}; const filename = path.join(__dirname, '..', file);
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, AbortController, AbortSignal, URL, URLSearchParams,
    require: name => {
      if (name === './auth') return { apiUrl: 'https://api.example.test', auth: { fetch } };
      if (name === './http-client') return load('lib/http-client.ts', fetch);
      if (name === './vocabulary-api') return { ApiError };
      if (name === './assessment-api') return load('lib/assessment-api.ts', fetch);
      if (name.startsWith('react')) return require(name);
      throw new Error('Unexpected dependency ' + name);
    },
  }, { filename }); return exports;
}
const tick = () => new Promise(resolve => setImmediate(resolve));
const initial = () => ({ id: 'OWN', revision: 0, text: '', status: 'DRAFT', prompt: {}, job: null });
const saved = (input, revision = input.expectedRevision + 1) => ({ ...initial(), text: input.text, revision });
const submitted = input => ({ ...saved(input), status: 'SUBMITTED', job: { status: 'WAITING_PROVIDER', result: null } });

test('writing APIs use authenticated no-store transport and exact attempt/UUID bodies', async () => {
  const calls = []; const client = load('lib/writing-api.ts', async (url, init) => { calls.push({ url, init }); return { ok: true, status: 202, json: async () => ({ status: 'SUBMITTED', job: { status: 'WAITING_PROVIDER', result: null } }) }; });
  const controller = new AbortController(); const input = { text: 'Private writing', expectedRevision: 3, requestId: 'fixed', locale: 'vi' };
  const result = await client.submitWriting('own/id', input, controller.signal);
  assert.equal(calls[0].url, '/api/writing/attempts/own%2Fid/submit'); assert.equal(calls[0].init.cache, 'no-store'); assert.deepEqual(JSON.parse(calls[0].init.body), input);
  assert.equal(result.job.result, null); assert.equal(result.job.status, 'WAITING_PROVIDER');
  controller.abort(); assert.equal(calls[0].init.signal.aborted, true);
});
test('API privacy/conflict failures remain errors instead of fabricated saved work', async () => {
  const client = load('lib/writing-api.ts', async () => ({ ok: false, status: 404, json: async () => ({ detail: 'Unavailable' }) }));
  await assert.rejects(client.loadWritingAttempt('other', new AbortController().signal), error => error.status === 404);
});
test('typing during a save sends a second revision without losing the later text', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); const calls = []; let release;
  const session = createWritingSession(initial(), { save: (id, input) => { calls.push({ ...input }); return calls.length === 1 ? new Promise(resolve => { release = () => resolve(saved(input)); }) : Promise.resolve(saved(input)); }, submit: async () => { throw new Error('No submission'); } }, () => 'r' + calls.length);
  session.edit('First'); const operation = session.save(); await tick(); session.edit('Second'); release(); await operation;
  assert.equal(calls.length, 2); assert.equal(calls[0].text, 'First'); assert.equal(calls[1].text, 'Second'); assert.equal(calls[1].expectedRevision, 1);
  assert.equal(session.getState().dirty, false); assert.equal(session.getState().text, 'Second'); session.dispose();
});
test('uncertain saves retry the identical payload before sending a later edit', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); const calls = []; let fail = true; let uuid = 0;
  const session = createWritingSession(initial(), { save: async (id, input) => { calls.push({ ...input }); if (fail) { fail = false; throw new Error('Lost receipt'); } return saved(input); }, submit: async () => {} }, () => 'r' + ++uuid);
  session.edit('A'); await assert.rejects(session.save()); session.edit('B'); await session.save();
  assert.deepEqual(calls[1], calls[0]); assert.equal(calls[2].text, 'B'); assert.equal(calls[2].expectedRevision, 1); assert.notEqual(calls[2].requestId, calls[1].requestId); session.dispose();
});
test('submit waits for an in-flight save and freezes editing until the receipt', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); let release; const submits = [];
  const session = createWritingSession(initial(), { save: (id, input) => new Promise(resolve => { release = () => resolve(saved(input)); }), submit: async (id, input) => { submits.push({ ...input }); return submitted(input); } }, () => 'uuid');
  session.edit('Saved before submit'); const saving = session.save(); await tick(); const finishing = session.submit('vi'); session.edit('Should be ignored');
  assert.equal(submits.length, 0); release(); await saving; await finishing;
  assert.equal(submits[0].expectedRevision, 1); assert.equal(submits[0].text, 'Saved before submit'); assert.equal(session.getState().attempt.job.result, null); session.dispose();
});
test('submission retries keep UUID, revision, locale and text after a lost receipt', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); const calls = []; let uuid = 0;
  const session = createWritingSession(initial(), { save: async (id, input) => saved(input), submit: async (id, input) => { calls.push({ ...input }); if (calls.length === 1) throw new Error('Offline'); return submitted(input); } }, () => 'r' + ++uuid);
  session.edit('Original response'); await assert.rejects(session.submit('vi')); assert.equal(session.getState().pendingSubmit, true);
  session.edit('Cannot replace uncertain submission'); await session.submit('en');
  assert.deepEqual(calls[1], calls[0]); assert.equal(session.getState().text, 'Original response'); assert.equal(session.getState().pendingSubmit, false); session.dispose();
});
test('failed pending save preserves submission intent and retry resolves its original receipt', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); let fail = true; const saves = []; const submits = [];
  const session = createWritingSession(initial(), { save: async (id, input) => { saves.push({ ...input }); if (fail) throw new Error('Offline'); return saved(input); }, submit: async (id, input) => { submits.push(input); return submitted(input); } }, () => 'id');
  session.edit('Keep me'); await assert.rejects(session.save()); await assert.rejects(session.submit('vi')); assert.equal(session.getState().pendingSubmit, true);
  session.edit('Frozen'); fail = false; await session.submit('vi');
  assert.deepEqual(saves[2], saves[0]); assert.equal(submits[0].text, 'Keep me'); assert.equal(submits[0].expectedRevision, 1); session.dispose();
});
test('revision conflict blocks silent overwrites and retains the local response', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); let calls = 0;
  const session = createWritingSession(initial(), { save: async () => { calls++; throw new ApiError(409, 'Stale'); }, submit: async () => { throw new Error('Must not submit'); } }, () => 'id');
  session.edit('Local writing'); await assert.rejects(session.save()); session.edit('Overwritten?'); await assert.rejects(session.save()); await assert.rejects(session.submit('vi'));
  assert.equal(calls, 1); assert.equal(session.getState().text, 'Local writing'); assert.equal(session.getState().error, 'conflict'); session.dispose();
});
test('deadline submission uses server-authoritative saved text, never awards a grade locally', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); const calls = [];
  const session = createWritingSession({ ...initial(), text: 'Saved draft', status: 'EXPIRED', revision: 2 }, { save: async () => { throw new Error('No late saves'); }, submit: async (id, input) => { calls.push(input); return { ...submitted(input), text: 'Saved draft' }; } }, () => 'deadline');
  session.edit('Late edit'); await session.submit('vi', true);
  assert.equal(calls[0].expectedRevision, 2); assert.equal(session.getState().text, 'Saved draft'); assert.equal(session.getState().attempt.job.result, null); session.dispose();
});
test('empty and oversized responses do not start a request; disposed sessions abort transport', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); let signal;
  const session = createWritingSession(initial(), { save: async (id, input, active) => { signal = active; return saved(input); }, submit: async () => { throw new Error('No empty submission'); } }, () => 'id');
  await assert.rejects(session.submit('vi')); assert.throws(() => session.edit('x'.repeat(10001))); session.edit('valid'); await session.save(); session.dispose(); assert.equal(signal.aborted, true);
});
const prompt = () => ({ slug: 'synthetic-only', title: 'Synthetic fixture only', taskType: 'EMAIL_REPLY', instructions: 'Test fixture; never seeded', minWords: 0, maxWords: 100, timeLimitSeconds: 60, rubric: [{ key: 'clarity', label: 'Fixture', weight: 100, description: 'Fixture only' }], published: false });
test('authoring enforces real publication sources/media and unique rubric weights', () => {
  const { parseWritingPrompt } = load('lib/writing-authoring.ts'); const parse = data => parseWritingPrompt(JSON.stringify(data));
  assert.equal(parse(prompt()).published, false);
  assert.throws(() => parse({ ...prompt(), published: true }));
  assert.throws(() => parse({ ...prompt(), taskType: 'PHOTO_SENTENCE', published: true, sourceUrl: 'https://example.test/source', rightsNote: 'Fixture' }));
  assert.throws(() => parse({ ...prompt(), rubric: [{ ...prompt().rubric[0], weight: 50 }] }));
  assert.throws(() => parse({ ...prompt(), rubric: [{ ...prompt().rubric[0], weight: 50 }, { ...prompt().rubric[0], weight: 50 }] }));
  assert.throws(() => parse({ ...prompt(), sourceUrl: 'javascript:alert(1)' }));
  assert.throws(() => parse({ ...prompt(), minWords: 101 }));
  assert.throws(() => parse({ ...prompt(), timeLimitSeconds: 3 }));
  const ready = parse({ ...prompt(), published: true, sourceUrl: 'https://example.test/source', rightsNote: 'Fixture rights', unexpectedAdminField: true });
  assert.equal(ready.published, true); assert.equal(ready.unexpectedAdminField, undefined);
});
test('CMS editing retains optimistic version without copying server-owned fields', () => {
  const { editableWritingPrompt } = load('lib/writing-authoring.ts'); const value = editableWritingPrompt({ ...prompt(), id: 'SERVER', version: 7, createdAt: 'server' });
  assert.equal(value.expectedVersion, 7); assert.equal(value.id, undefined); assert.equal(value.createdAt, undefined);
});
test('word counts handle contractions, hyphenation and punctuation without grading content', () => {
  const { countWritingWords, writingWordRangeStatus } = load('components/study/writing-editor.tsx');
  assert.equal(countWritingWords("I’m writing a follow-up email."), 5); assert.equal(countWritingWords('  ... — !  '), 0); assert.equal(countWritingWords('One\n\ntwo'), 2);
  assert.equal(writingWordRangeStatus(10, 50, 150), 'UNDER');
  assert.equal(writingWordRangeStatus(80, 50, 150), 'IN_RANGE');
  assert.equal(writingWordRangeStatus(180, 50, 150), 'OVER');
  assert.equal(writingWordRangeStatus(10, 0, 0), null);
});

test('empty server draft at expiry is a validation failure, preserving local text without an infinite retry state', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); let requests = 0;
  const session = createWritingSession(initial(), { save: async () => { throw new Error('Not saved'); }, submit: async () => { requests++; throw new ApiError(400, 'Empty saved draft'); } }, () => 'id');
  session.edit('Unsaved local writing'); await assert.rejects(session.submit('vi', true));
  assert.equal(session.getState().error, 'validation'); assert.equal(session.getState().text, 'Unsaved local writing');
  assert.equal(session.getState().pendingSubmit, false); assert.equal(session.getState().submitting, false); assert.equal(requests, 1); session.dispose();
});
test('a definite validation rejection before deadline allows an explicit corrected response', async () => {
  const { createWritingSession } = load('lib/writing-session.ts'); let fail = true; const calls = []; let id = 0;
  const session = createWritingSession(initial(), { save: async (id, input) => saved(input), submit: async (id, input) => { calls.push({ ...input }); if (fail) throw new ApiError(400, 'Invalid'); return submitted(input); } }, () => 'id' + ++id);
  session.edit('Original'); await assert.rejects(session.submit('vi')); session.edit('Corrected'); fail = false; await session.submit('vi');
  assert.equal(calls[1].text, 'Corrected'); assert.notEqual(calls[1].requestId, calls[0].requestId); session.dispose();
});
