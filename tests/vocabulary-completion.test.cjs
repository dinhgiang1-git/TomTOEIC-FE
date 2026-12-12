const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm'); const ts = require('typescript');
function moduleFrom(relative, require) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, relative), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, require, Error, AbortSignal });
  return exports;
}
const round = moduleFrom('../lib/vocabulary-round.ts', () => { throw Error('Unexpected dependency'); });
const words = [{ id: 'one', term: 'one' }, { id: 'two', term: 'two' }];
test('ending a round early never turns unattempted or incorrect words into mastered words', () => {
  const answers = round.recordRoundAnswer(words, {}, words[0], false);
  const summary = round.summarizeVocabularyRound(words, answers);
  assert.equal(summary.complete, false); assert.equal(summary.answered, 1); assert.equal(summary.correct, 0);
  assert.equal(summary.review.length, 2); assert.equal(summary.remaining, 1);
});
test('revisiting a word does not double-count completion; retrying it correctly removes it from the review list', () => {
  let answers = round.recordRoundAnswer(words, {}, words[0], false);
  answers = round.recordRoundAnswer(words, answers, words[0], true);
  answers = round.recordRoundAnswer(words, answers, words[1], true);
  answers = round.recordRoundAnswer(words, answers, { id: 'outside', term: 'outside' }, true);
  const summary = round.summarizeVocabularyRound(words, answers);
  assert.equal(summary.complete, true); assert.equal(summary.answered, 2); assert.equal(summary.correct, 2); assert.equal(summary.review.length, 0);
});
function learningHarness({ remote = true, stored = {}, failStorage = false, grade, stateRequest } = {}) {
  const slots = [], deps = [], effects = []; let cursor = 0;
  const server = new Map(); const resource = { data: [], retry() {} };
  const context = { user: remote ? { id: 'user-one' } : null, ready: true, progress: { lessons: stored }, saveLesson(slug, value) { if (failStorage) return false; context.progress.lessons[slug] = { value }; return true; } };
  const hook = moduleFrom('../components/use-unit-learning.ts', name => {
    if (name === 'react') return {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], update => { slots[i] = typeof update === 'function' ? update(slots[i]) : update; }]; },
      useRef(initial) { const i = cursor++; return slots[i] ?? (slots[i] = { current: initial }); },
      useEffect(effect, next) { const i = cursor++; if (!deps[i] || next.some((item, index) => item !== deps[i][index])) { deps[i] = next; effects.push(effect); } },
    };
    if (name === './progress-provider') return { useProgress: () => context };
    if (name === './use-api-resource') return { useApiResource: () => resource };
    if (name === '../lib/vocabulary-api') return { ApiError: class extends Error { constructor(status, message) { super(message); this.status = status; } }, vocabularyRequest: stateRequest ?? (async () => { throw Error('Unexpected write'); }) };
    if (name === '../lib/leaderboard-api') return { checkVocabularyForPoints: grade ?? (async (id, mode, answer, duration, unitId) => {
      const correct = answer === id;
      if (correct) server.set(id, { unitId, wordId: id, known: true, flagged: id === 'one', updatedAt: 'now' });
      return { correct, pointsAwarded: 0, state: server.get(id) ?? null, progress: { unitId, wordCount: 2, knownCount: server.size, flaggedCount: 1 } };
    }) };
    throw Error(name);
  });
  const topic = { slug: 'unit-one', unitId: remote ? 'unit-one' : undefined, words };
  return { context, resource, server, render() { cursor = 0; effects.length = 0; const result = hook.useUnitLearning(topic); effects.forEach(effect => effect()); return result; } };
}
test('server-confirmed correct answers reach 100 percent, preserve flags and survive reloading unit states', async () => {
  const view = learningHarness(); view.render();
  for (const word of words) await view.render().grade(word, 'typing', word.id, false, 1000);
  assert.equal(words.filter(view.render().known).length, 2);
  assert.equal(view.server.get('one').flagged, true);
  await view.render().grade(words[0], 'choice', 'wrong', true, 500);
  assert.equal(words.filter(view.render().known).length, 2);
  const reloaded = learningHarness(); reloaded.resource.data = [...view.server.values()]; reloaded.render();
  assert.equal(words.filter(reloaded.render().known).length, 2);
});
test('guest correct answers survive reload through saved knownWords without a server score', async () => {
  const stored = {}; const view = learningHarness({ remote: false, stored }); view.render();
  for (const word of words) await view.render().grade(word, 'typing', word.id, true);
  const reloaded = learningHarness({ remote: false, stored }); reloaded.render();
  assert.equal(words.filter(reloaded.render().known).length, 2);
  assert.equal(await reloaded.render().grade(words[0], 'typing', 'wrong', false), false);
  assert.equal(reloaded.render().known(words[0]), true);
});
test('failed network or local storage never confirms a saved answer', async () => {
  const network = learningHarness({ grade: async () => { throw Error('offline'); } }); network.render();
  assert.equal(await network.render().grade(words[0], 'typing', 'one', true), undefined);
  assert.equal(network.render().known(words[0]), false); assert.equal(network.render().error.message, 'offline');
  const local = learningHarness({ remote: false, failStorage: true }); local.render();
  assert.equal(await local.render().grade(words[0], 'typing', 'one', true), undefined);
  assert.equal(local.render().known(words[0]), false);
});
test('a late grading response cannot update the newly signed-in account', async () => {
  let resolve; const view = learningHarness({ grade: () => new Promise(done => { resolve = done; }) }); view.render();
  const pending = view.render().grade(words[0], 'typing', 'one', true);
  view.context.user = { id: 'user-two' }; view.render();
  resolve({ correct: true, state: { unitId: 'unit-one', wordId: 'one', known: true, flagged: false } });
  assert.equal(await pending, undefined); assert.equal(view.render().known(words[0]), false);
});

test('graded requests include the actual unit and answer, never a client score or correctness claim', async () => {
  let command; let changed = 0;
  const api = moduleFrom('../lib/leaderboard-api.ts', name => {
    if (name === './auth') return { apiUrl: '', auth: { fetch: async (path, init) => { command = { path, body: JSON.parse(init.body) }; return { ok: true, json: async () => ({ correct: true, referenceAnswer: 'one', pointsAwarded: 1, state: { unitId: 'unit-one', wordId: 'one', known: true, flagged: true }, progress: { unitId: 'unit-one', knownCount: 1, wordCount: 2, flaggedCount: 1 } }) }; } } };
    if (name === './review-events') return { notifyReviewsChanged() {} };
    if (name === './vocabulary-progress-events') return { notifyVocabularyProgressChanged() { changed++; } };
    if (name === './vocabulary-api') return { ApiError: Error };
    throw Error(name);
  });
  const result = await api.checkVocabularyForPoints('one', 'typing', 'one', 1200, 'unit-one');
  assert.deepEqual(command.body, { mode: 'typing', answer: 'one', durationMs: 1200, unitId: 'unit-one' });
  assert.equal(result.state.flagged, true); assert.equal(result.progress.knownCount, 1); assert.equal(changed, 1);
});
test('an older grading API still requires a real saved state before reporting completion', async () => {
  const view = learningHarness({ grade: async () => ({ correct: true, pointsAwarded: 0 }) }); view.render();
  assert.equal(await view.render().grade(words[0], 'typing', 'one', true), undefined);
  assert.equal(view.render().known(words[0]), false); assert.ok(view.render().error);
});

test('the completion screen distinguishes a finished practice round from actual 100-percent mastery', () => {
  const React = require('react'); const { renderToStaticMarkup } = require('react-dom/server');
  const { VocabularyRoundComplete } = moduleFrom('../components/study/vocabulary-round-complete.tsx', name => {
    if (name === './round-celebration') return moduleFrom('../components/study/round-celebration.tsx', dependency => {
      if(dependency==='../preferences-provider')return {usePreferences:()=>({preferences:{language:'vi'}})};
      if(dependency==='../progress-provider')return {useProgress:()=>({user:null})};
      if(dependency==='../../lib/study-feedback')return moduleFrom('../lib/study-feedback.ts',require);
      if(dependency==='../../lib/leaderboard-api')return {loadLeaderboard:async()=>({})};
      if(dependency==='./use-answer-feedback')return {useAnswerFeedback:()=>({playComplete(){},stop(){}})};
      if(dependency==='./use-count-up')return {useCountUp:value=>value};
      if(dependency==='./completion-confetti')return moduleFrom('../components/study/completion-confetti.tsx',require);
      if(dependency==='../ui/progress-bar')return {ProgressBar:props=>React.createElement('progress',{value:props.value,max:props.max})};
      return require(dependency);
    });
    if (name === 'next/link') return { default: ({ children, ...props }) => React.createElement('a', props, children) };
    if (name === '../ui/button') return { Button: ({ children, variant, size, ...props }) => React.createElement('button', props, children) };
    if (name === '../ui/progress-bar') return { ProgressBar: props => React.createElement('progress', { value: props.value, max: props.max, 'aria-label': props['aria-label'] }) };
    return require(name);
  });
  const summary = round.summarizeVocabularyRound(words, { one: true, two: true });
  const props = { summary, known: 2, total: 2, remote: true, en: false, bookHref: '/tu-vung/a1/', onReview() {}, onRestart() {}, onStudyAll() {} };
  const full = renderToStaticMarkup(React.createElement(VocabularyRoundComplete, props));
  assert.match(full, /completion-confetti/); assert.doesNotMatch(full, /Hẹn gặp lại những từ này|Chủ đề của bạn|Tiến độ đã được ghi nhận/);
  assert.match(full, /100%/); assert.match(full, /Bạn đã thuộc trọn chủ đề!/); assert.match(full, /href="\/tu-vung\/a1\/"/);
  const partial = renderToStaticMarkup(React.createElement(VocabularyRoundComplete, { ...props, known: 0 }));
  const stopped = renderToStaticMarkup(React.createElement(VocabularyRoundComplete, { ...props, known: 0, summary: round.summarizeVocabularyRound(words, {}) }));
  assert.doesNotMatch(stopped, /completion-confetti|<dl/);
  assert.match(partial, /0%/); assert.doesNotMatch(partial, /Bạn đã thuộc trọn chủ đề!/);
});


test('a server-confirmed correct answer from an older API is saved through scoped state PUT with the latest flag preserved', async () => {
  const calls = [];
  const view = learningHarness({ grade: async () => ({ correct: true, pointsAwarded: 1 }), stateRequest: async (path, options) => {
    calls.push({ path, options });
    if (!options.method) return [{ wordId: 'one', unitId: 'unit-one', known: false, flagged: true }];
    return { wordId: 'one', unitId: 'unit-one', known: true, flagged: true };
  } }); view.render();
  assert.equal(await view.render().grade(words[0], 'typing', 'one', false), true);
  assert.equal(view.render().known(words[0]), true);
  assert.equal(calls.length, 2); assert.equal(calls[0].path, '/me/units/unit-one/states');
  assert.equal(calls[1].path, '/me/units/unit-one/words/one/state');
  assert.equal(calls[1].options.body.known, true); assert.equal(calls[1].options.body.flagged, true);
});
test('an incorrect server answer never uses the legacy save fallback, even when the client thought it correct', async () => {
  let writes = 0; const view = learningHarness({ grade: async () => ({ correct: false, pointsAwarded: 0 }), stateRequest: async () => { writes++; } }); view.render();
  assert.equal(await view.render().grade(words[0], 'typing', 'one', true), false);
  assert.equal(writes, 0); assert.equal(view.render().known(words[0]), false);
});
test('failure or mismatched ownership in a fallback PUT cannot claim that progress was saved', async () => {
  for (const fail of [true, false]) {
    const view = learningHarness({ grade: async () => ({ correct: true, pointsAwarded: 0 }), stateRequest: async (path, options) => {
      if (!options.method) return [];
      if (fail) throw Error('offline during state save');
      return { wordId: 'one', unitId: 'another-unit', known: true, flagged: false };
    } }); view.render();
    assert.equal(await view.render().grade(words[0], 'typing', 'one', true), undefined);
    assert.equal(view.render().known(words[0]), false); assert.ok(view.render().saveError);
    assert.equal(view.render().loadError, undefined);
  }
});
test('switching accounts while legacy states load cancels the later PUT', async () => {
  let resolve, ready, writes = 0;
  const started = new Promise(done => { ready = done; });
  const view = learningHarness({ grade: async () => ({ correct: true, pointsAwarded: 0 }), stateRequest: (path, options) => {
    if (!options.method) return new Promise(done => { resolve = done; ready(); });
    writes++; return Promise.resolve({});
  } }); view.render();
  const pending = view.render().grade(words[0], 'typing', 'one', true); await started;
  view.context.user = { id: 'user-two' }; view.render(); resolve([]);
  assert.equal(await pending, undefined); assert.equal(writes, 0);
});
test('save errors distinguish session, validation and server failures without blaming every failure on connectivity', () => {
  const { vocabularySaveErrorMessage } = moduleFrom('../lib/vocabulary-save-error.ts', () => { throw Error('Unexpected dependency'); });
  assert.match(vocabularySaveErrorMessage({ status: 401 }, false), /đăng nhập/);
  assert.match(vocabularySaveErrorMessage({ status: 400 }, false), /Tải lại chủ đề/);
  assert.match(vocabularySaveErrorMessage({ status: 503 }, false), /Máy chủ/);
  assert.match(vocabularySaveErrorMessage(new TypeError('offline'), false), /kết nối/);
  assert.match(vocabularySaveErrorMessage({ status: 401 }, true), /session expired/);
});

test('round reward display sums only server-confirmed receipts, hides another account and resets per round',async()=>{
 let calls=0;const view=learningHarness({grade:async(id,mode,answer,duration,unitId)=>({correct:true,pointsAwarded:calls++===0?1:0,state:{wordId:id,unitId,known:true,flagged:false}})});view.render();
 await view.render().grade(words[0],'typing','one',true);assert.equal(view.render().pointsEarned,1);
 await view.render().grade(words[0],'typing','one',true);assert.equal(view.render().pointsEarned,1);
 view.context.user={id:'other'};assert.equal(view.render().pointsEarned,0);
 view.context.user={id:'user-one'};view.render().resetPoints();assert.equal(view.render().pointsEarned,0);
});
