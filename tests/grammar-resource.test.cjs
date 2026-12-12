const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function mount() {
  let cursor = 0, effects = [], states = [], deps = [], cleanups = [];
  const requests = [], exports = {};
  const loader = (path, signal) => new Promise((resolve, reject) => requests.push({ path, signal, resolve, reject }));
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../components/use-grammar-resource.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, AbortController,
    require: name => name === '../lib/grammar-api' ? { grammarRequest: loader } : {
      useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], update => { states[index] = typeof update === 'function' ? update(states[index]) : update; }]; },
      useCallback(fn) { cursor++; return fn; },
      useEffect(fn, next) { const index = cursor++; if (!deps[index] || next.some((item, i) => item !== deps[index][i])) { deps[index] = next; effects.push(() => { cleanups[index]?.(); cleanups[index] = fn(); }); } },
    },
  });
  return { requests, render(path) { cursor = 0; effects = []; const view = exports.useGrammarResource(path, loader); for (const effect of effects) effect(); return view; } };
}
test('changing lesson paths cannot expose the previous lesson as fresh data; an aborted late response cannot win', async () => {
  const view = mount(); view.render('/lesson-one'); view.render('/lesson-two');
  assert.equal(view.requests[0].signal.aborted, true);
  view.requests[0].resolve({ title: 'Old lesson' }); await Promise.resolve();
  assert.equal(view.render('/lesson-two').data, undefined);
  view.requests[1].resolve({ title: 'New lesson' }); await Promise.resolve();
  assert.equal(view.render('/lesson-two').data.title, 'New lesson');
});
test('cached lesson content is available synchronously on back navigation without a skeleton-only request', async () => {
  const view = mount(); view.render('/one'); view.requests[0].resolve({ title: 'One' }); await Promise.resolve(); view.render('/one');
  view.render('/two'); view.requests[1].resolve({ title: 'Two' }); await Promise.resolve(); view.render('/two');
  assert.equal(view.render('/one').data.title, 'One');
  assert.equal(view.requests.length, 2);
});
test('a current request failure remains an explicit error instead of a fabricated lesson or endless pending state', async () => {
  const view = mount(); view.render('/failed'); view.requests[0].reject(new Error('offline')); await Promise.resolve(); await Promise.resolve();
  const failed = view.render('/failed'); assert.equal(failed.data, undefined); assert.equal(failed.error.message, 'offline');
});
