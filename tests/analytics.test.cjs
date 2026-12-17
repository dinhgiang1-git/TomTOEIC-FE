const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, fetch = () => { throw new Error('unexpected request'); }) {
  const filename = path.join(__dirname, '../lib/', file);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, AbortSignal,
    require: name => {
      if (name === './auth') return { auth: { fetch }, apiUrl: 'https://api.example.test' };
      if (name === './http-client') return load('http-client.ts', fetch);
      if (name === './vocabulary-progress-events') return { notifyVocabularyProgressChanged() {} }; if (name === './review-events') return { notifyReviewsChanged() {} };
      if (name === './vocabulary-api') return { ApiError: class extends Error {} };
      throw new Error(`Unexpected dependency ${name}`);
    },
  }, { filename });
  return exports;
}
function summary() {
  return {
    days: 30, timezone: 'Asia/Ho_Chi_Minh', fromDate: '2026-11-10', toDate: '2026-12-09', asOf: '2026-12-09T02:00:00Z',
    eventCount: 0, gradedCount: 0, correctCount: 0, accuracyPercent: null,
    trackedDurationMs: 0, timedEventCount: 0, studyMinutes: 0, durationCoveragePercent: 0, minimumSkillAttempts: 3,
    domains: ['VOCABULARY', 'GRAMMAR', 'LISTENING', 'DIAGNOSTIC', 'EXAM'].map(domain => ({ domain, eventCount: 0, gradedCount: 0, correctCount: 0, trackedDurationMs: 0, timedEventCount: 0 })),
    weakSkills: [],
  };
}

test('foreground clock excludes hidden intervals and stops before network/feedback time', () => {
  let now = 0;
  const clock = load('attempt-clock.ts').createAttemptClock(() => now);
  clock.resume();
  now = 2400;
  clock.pause(); // tab hidden
  now = 302400;
  clock.resume();
  clock.resume(); // repeated visibility notification must not reset the start
  now = 303000;
  assert.equal(clock.take(), 3000);
  now = 333000; // network/AI delay or feedback inspection
  assert.equal(clock.take(), 3000);
});

test('new questions start independently and durations stay within API bounds', () => {
  let now = 0;
  const { createAttemptClock } = load('attempt-clock.ts');
  const previous = createAttemptClock(() => now);
  previous.resume();
  now = 500;
  assert.equal(previous.take(), 500);
  const next = createAttemptClock(() => now);
  assert.equal(next.take(), 0);
  next.resume();
  now += 7200000;
  assert.equal(next.take(), 3600000);
});

test('summary uses only authenticated transport and retains unknown accuracy as null', async () => {
  const data = summary();
  const controller = new AbortController();
  const api = load('analytics-api.ts', async (url, init) => {
    assert.equal(url, '/api/analytics/me/summary?days=30');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.signal.aborted, false);
    controller.abort();
    assert.equal(init.signal.aborted, true);
    return { ok: true, json: async () => data };
  });
  const result = await api.loadLearningSummary(30, controller.signal);
  assert.equal(result, data);
  assert.equal(result.accuracyPercent, null);
  assert.equal(result.domains[0].accuracyPercent, undefined);
});

test('API failures and malformed summaries are not converted to empty statistics', async () => {
  const controller = new AbortController();
  const failing = load('analytics-api.ts', async () => ({ ok: false, status: 503 }));
  await assert.rejects(failing.loadLearningSummary(30, controller.signal), /unavailable/);
  const { parseLearningSummary } = load('analytics-api.ts');
  assert.throws(() => parseLearningSummary({}), /Invalid/);
  assert.throws(() => parseLearningSummary({ ...summary(), eventCount: -1 }), /Invalid/);
  assert.throws(() => parseLearningSummary({ ...summary(), gradedCount: 1, correctCount: 2, accuracyPercent: 200 }), /Invalid/);
  assert.throws(() => parseLearningSummary({ ...summary(), gradedCount: 1 }), /Invalid/);
  assert.equal(parseLearningSummary(summary()).eventCount, 0);
  assert.equal(parseLearningSummary({ ...summary(), domains: [...summary().domains, { domain: 'SPEAKING', eventCount: 1, gradedCount: 1, correctCount: 1, accuracyPercent: 100, trackedDurationMs: 0, timedEventCount: 0 }, { domain: 'WRITING', eventCount: 1, gradedCount: 1, correctCount: 1, accuracyPercent: 100, trackedDurationMs: 0, timedEventCount: 0 }] }).domains.length, 7);
});

test('invalid summary windows never reach the authenticated transport', async () => {
  const api = load('analytics-api.ts');
  for (const days of [0, 366, 1.5, NaN]) await assert.rejects(api.loadLearningSummary(days, new AbortController().signal), /Invalid/);
});

test('vocabulary checks send answer and observed duration, including a wrong attempt, without client scoring', async () => {
  const api = load('leaderboard-api.ts', async (url, init) => {
    assert.equal(url, '/api/vocabulary/words/WORD/check');
    assert.deepEqual(JSON.parse(init.body), { mode: 'typing', answer: 'wrong answer', durationMs: 2400 });
    return { ok: true, json: async () => ({ correct: false, referenceAnswer: 'word', pointsAwarded: 0 }) };
  });
  const result = await api.checkVocabularyForPoints('WORD', 'typing', 'wrong answer', 2400);
  assert.equal(result.correct, false);
  assert.equal(result.pointsAwarded, 0);
});

test('grammar grading forwards timing while verdict remains server-owned', async () => {
  const api = load('grammar-api.ts', async (url, init) => {
    assert.equal(url, '/api/grammar/exercises/EXERCISE/grade');
    assert.deepEqual(JSON.parse(init.body), { answer: 'Một bản dịch', language: 'vi', durationMs: 8000 });
    return { ok: true, json: async () => ({ verdict: 'partial', source: 'ai', feedback: 'Thử lại nhé', referenceTranslation: 'Bản tham khảo' }) };
  });
  const result = await api.gradeGrammarTranslation('EXERCISE', 'Một bản dịch', 'vi', new AbortController().signal, true, 8000);
  assert.equal(result.verdict, 'partial');
});

test('selected distractor ID accompanies the canonical answer without client verdict fields',async()=>{
 const api=load('leaderboard-api.ts',async(url,init)=>{assert.deepEqual(JSON.parse(init.body),{mode:'choice',answer:'nghĩa của lựa chọn',durationMs:1500,unitId:'UNIT',selectedOptionId:'OPTION'});return {ok:true,json:async()=>({correct:false,referenceAnswer:'đúng',pointsAwarded:0})};});
 await api.checkVocabularyForPoints('WORD','choice','nghĩa của lựa chọn',1500,'UNIT','OPTION');
});
