const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
function api(fetch = () => { throw new Error('unexpected request'); }, changed = () => {}) {
  const filename = path.join(__dirname, '../lib/review-api.ts');
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, AbortSignal, require: name => {
    if (name === './auth') return { auth: { fetch } };
    if (name === './vocabulary-api') return { ApiError };
    if (name === './review-events') return { notifyReviewsChanged: changed };
    throw new Error(`Unexpected dependency ${name}`);
  } }, { filename });
  return exports;
}
const dueAt = '2026-12-09T02:00:00Z';
const snapshot = () => ({ id: 'CARD', wordId: 'WORD', revision: 0, state: 'NEW', stability: 0, difficulty: 5, elapsedDays: 0, scheduledDays: 0, reps: 0, lapses: 0, dueAt });
const intervals = () => [1, 2, 3, 4].map(rating => ({ rating, label: String(rating), intervalSeconds: [120, 420, 1200, 345600][rating - 1], scheduledDays: rating === 4 ? 4 : 0, nextState: 'REVIEW', dueAt }));
const card = () => ({ ...snapshot(), word: { id: 'WORD', term: 'sample', meaning: 'ví dụ', additionalMeanings: [], audio: [] }, nextIntervals: intervals() });
const queue = () => ({ asOf: dueAt, timezone: 'Asia/Ho_Chi_Minh', dueCount: 1, newCount: 1, reviewedToday: 2, reviewCountToday: 3, nextDueAt: null, items: [card()] });
const receipt = () => ({ card: { ...snapshot(), revision: 1, state: 'LEARNING' }, nextIntervals: intervals(), pointsAwarded: 0 });

test('due queue is private and retains server interval previews instead of deriving intervals from rating', async () => {
  const data = queue();
  const controller = new AbortController();
  const client = api(async (url, init) => {
    assert.equal(url, '/api/vocabulary/reviews/due?limit=20');
    assert.equal(init.cache, 'no-store');
    controller.abort();
    assert.equal(init.signal.aborted, true);
    return { ok: true, json: async () => data };
  });
  const result = await client.loadReviewQueue(controller.signal);
  assert.equal(result, data);
  assert.equal(client.formatReviewInterval(result.items[0].nextIntervals[1].intervalSeconds, false), '7 phút');
  assert.equal(client.formatReviewInterval(result.items[0].nextIntervals[3].intervalSeconds, true), '4 days');
});

test('a valid empty queue remains distinct from malformed or failed data', async () => {
  const client = api();
  assert.equal(client.parseReviewQueue({ ...queue(), dueCount: 0, newCount: 0, items: [] }).dueCount, 0);
  for (const value of [{}, { ...queue(), dueCount: -1 }, { ...queue(), nextDueAt: 'invalid' }, { ...queue(), items: [{ ...card(), wordId: 'OTHER' }] }, { ...queue(), items: [{ ...card(), nextIntervals: [intervals()[0], intervals()[0]] }] }]) {
    assert.throws(() => client.parseReviewQueue(value), /Invalid review queue/);
  }
  const failing = api(async () => ({ ok: false, status: 503 }));
  await assert.rejects(failing.loadReviewQueue(new AbortController().signal), error => error.status === 503);
});

test('bad queue limits never make a network request', async () => {
  const client = api();
  for (const limit of [0, 101, 2.5, NaN]) await assert.rejects(client.loadReviewQueue(new AbortController().signal, limit), /Invalid/);
});

test('network retry preserves the exact UUID, revision and duration and cannot submit identity or correctness', async () => {
  const calls = [];
  let changes = 0;
  const client = api(async (url, init) => {
    calls.push({ url, init });
    if (calls.length === 1) throw new Error('response lost');
    return { ok: true, json: async () => receipt() };
  }, () => changes++);
  const input = { rating: 3, durationMs: 2400, requestId: '528e0746-7f3e-4c22-9ba4-fd45ca034c61', expectedRevision: 0, userId: 'FORGED', correct: true, points: 999 };
  const signal = new AbortController().signal;
  await assert.rejects(client.submitReview('WORD', input, signal));
  assert.equal(changes, 0);
  const result = await client.submitReview('WORD', input, signal);
  assert.equal(result.pointsAwarded, 0);
  assert.equal(changes, 1);
  assert.equal(calls[0].init.body, calls[1].init.body);
  assert.equal(calls[1].url, '/api/vocabulary/reviews/WORD');
  assert.equal(calls[1].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[1].init.body), { rating: 3, durationMs: 2400, requestId: input.requestId, expectedRevision: 0 });
});

test('conflict and inaccessible cards retain HTTP status for explicit reload, without success notifications', async () => {
  let changes = 0;
  for (const status of [401, 404, 409]) {
    const client = api(async () => ({ ok: false, status }), () => changes++);
    await assert.rejects(client.submitReview('WORD', { rating: 1, requestId: 'key', expectedRevision: 0 }, new AbortController().signal), error => error.status === status);
  }
  assert.equal(changes, 0);
});

test('receipt for another word is rejected and does not advance counts', async () => {
  let changes = 0;
  const client = api(async () => ({ ok: true, json: async () => ({ ...receipt(), card: { ...snapshot(), wordId: 'OTHER' } }) }), () => changes++);
  await assert.rejects(client.submitReview('WORD', { rating: 3, requestId: 'key', expectedRevision: 0 }, new AbortController().signal), /Invalid review receipt/);
  assert.equal(changes, 0);
});

test('interval labels support seconds, hours, days and unavailable values without fake schedules', () => {
  const { formatReviewInterval } = api();
  assert.equal(formatReviewInterval(0, false), 'Ngay');
  assert.equal(formatReviewInterval(30, true), '30 sec');
  assert.equal(formatReviewInterval(7200, false), '2 giờ');
  assert.equal(formatReviewInterval(-1, false), '—');
  assert.equal(formatReviewInterval(NaN, true), '—');
});
