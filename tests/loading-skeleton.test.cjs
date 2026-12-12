const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
function load(relative, overrides = {}) {
  const filename = path.resolve(__dirname, relative);
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, require: name => {
      if (overrides[name]) return overrides[name];
      if (name.startsWith('.')) {
        const resolved = path.resolve(path.dirname(filename), name);
        return load(path.relative(__dirname, resolved + (fs.existsSync(resolved + '.tsx') ? '.tsx' : '.ts')), overrides);
      }
      return require(name);
    },
  });
  return exports;
}
const skeletons = load('../components/ui/loading-skeleton.tsx');
test('all route fallbacks render on the server with an accessible status and no fake interactive controls', () => {
  for (const kind of ['catalog', 'grammar', 'study', 'media', 'writing', 'rows', 'cards', 'exam', 'plans', 'leaderboard', 'shelves']) {
    const html = renderToStaticMarkup(React.createElement(skeletons.RouteSkeleton, { kind }));
    assert.match(html, /role="status"/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /aria-hidden="true"/);
    assert.doesNotMatch(html, /<(button|a|input|textarea|select)\b/);
  }
});
test('a failed request replaces the supplied loading view with a retryable alert in both languages', () => {
  for (const language of ['vi', 'en']) {
    const { ApiFeedback } = load('../components/api-feedback.tsx', {
      './preferences-provider': { usePreferences: () => ({ preferences: { language } }) },
      './ui/button': { Button: ({ children, ...props }) => React.createElement('button', props, children) },
    });
    const props = { retry() {}, loading: React.createElement(skeletons.StudySkeleton) };
    const pending = renderToStaticMarkup(React.createElement(ApiFeedback, props));
    assert.match(pending, /aria-busy="true"/);
    const failed = renderToStaticMarkup(React.createElement(ApiFeedback, { ...props, error: new Error('offline') }));
    assert.match(failed, /role="alert"/);
    assert.match(failed, /<button/);
    assert.doesNotMatch(failed, /aria-busy|skeleton-block/);
  }
});
