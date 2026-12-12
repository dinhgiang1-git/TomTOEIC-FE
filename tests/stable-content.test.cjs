const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
function mount() {
  const exports = {}, refs = [];
  let cursor, effects, enabled, filled;
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../components/ui/stable-content.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, require: name => {
      if (name === 'react') return { useRef: initial => refs[cursor++] ?? (refs[cursor - 1] = { current: initial }), useLayoutEffect: fn => effects.push(fn) };
      if (name === '../study/use-stable-height') return { useStableHeight: (value, fill) => { enabled = value; filled = fill; return { ref: null, minHeight: 420 }; } };
      return require(name);
    },
  });
  return { render(pending, text, error = false, fill = false) {
    cursor = 0; effects = [];
    const element = exports.StableContent({ pending, fill, label: 'Updating', children: React.createElement(error ? 'p' : 'button', error ? { role: 'alert' } : {}, text) });
    const html = renderToStaticMarkup(element);
    for (const effect of effects) effect();
    return { html, enabled, filled };
  } };
}
test('initial loading renders its own placeholder without caching its height as a completed workspace', () => {
  const view = mount(); const pending = view.render(true, 'Initial skeleton');
  assert.match(pending.html, /Initial skeleton/); assert.match(pending.html, /aria-busy="true"/);
  assert.equal(pending.enabled, false);
  const loaded = view.render(false, 'Lesson one'); assert.equal(loaded.enabled, true);
  assert.doesNotMatch(loaded.html, /Initial skeleton|inert=""/);
});
test('successive pending changes retain the last committed lesson and block mouse, keyboard and screen-reader interaction', () => {
  const view = mount(); view.render(false, 'Lesson one');
  for (const next of ['Lesson two skeleton', 'Lesson three skeleton']) {
    const pending = view.render(true, next);
    assert.match(pending.html, /Lesson one/); assert.doesNotMatch(pending.html, /skeleton/);
    assert.match(pending.html, /inert=""/); assert.match(pending.html, /aria-hidden="true"/);
    assert.match(pending.html, /role="status"/); assert.equal(pending.enabled, false);
  }
  const loaded = view.render(false, 'Lesson three');
  assert.match(loaded.html, /Lesson three/); assert.doesNotMatch(loaded.html, /Lesson one|inert=""/);
});
test('a failed update replaces retained content with a real alert and an explicit retry can recover', () => {
  const view = mount(); view.render(false, 'Old results'); view.render(true, 'Pending');
  const failed = view.render(false, 'Could not load', true);
  assert.match(failed.html, /role="alert"/); assert.doesNotMatch(failed.html, /Old results|inert=""/);
  const recovered = view.render(false, 'New results'); assert.match(recovered.html, /New results/);
});
test('a newly scoped workspace cannot retain content from a previously mounted account', () => {
  const firstAccount = mount(); firstAccount.render(false, 'Private old account');
  const nextAccount = mount().render(true, 'New account skeleton');
  assert.doesNotMatch(nextAccount.html, /Private old account/); assert.match(nextAccount.html, /New account skeleton/);
});


test('filled content opts into intrinsic measurement while keeping the pending content retention behavior', () => {
 const v=mount();const loaded=v.render(false,'Study card',false,true);
 assert.equal(loaded.filled,true);assert.match(loaded.html,/stable-content-fill/);assert.match(loaded.html,/min-height:420px/);
 const pending=v.render(true,'New card',false,true);assert.match(pending.html,/Study card/);assert.doesNotMatch(pending.html,/New card/);assert.match(pending.html,/inert=""/);
});
