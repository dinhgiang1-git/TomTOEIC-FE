const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const vm = require('node:vm'); const path = require('node:path'); const ts = require('typescript');
function harness() {
  const values = new Map(); const frames = new Map(); const listeners = new Map(); let effects = []; let nextFrame = 0; let observer; let reduced = false;
  class Element {}
  class HTMLAnchorElement extends Element {
    constructor(card, href = 'https://tomtoeic.invalid/detail/') { super(); this.card = card; this.href = href; this.target = ''; }
    hasAttribute() { return false; }
    closest(selector) { if (selector === 'a[href],button[data-return-open]') return this; if (selector === '[data-return-card]') return this.card; return null; }
  }
  const root = { cards: [], querySelectorAll(selector) { return this.cards.filter(card => !selector.includes('[data-last-viewed]') || card.dataset.lastViewed); }, contains(card) { return this.cards.includes(card); }, closest() { return null; } };
  const window = { location: { pathname: '/catalog/', origin: 'https://tomtoeic.invalid' }, sessionStorage: { setItem: (key, value) => values.set(key, value), getItem: key => values.get(key) ?? null },
    requestAnimationFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; }, cancelAnimationFrame: id => frames.delete(id), matchMedia: () => ({ matches: reduced }),
    addEventListener: (name, callback) => { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(callback); }, removeEventListener: (name, callback) => listeners.get(name)?.delete(callback) };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const exports = {}; cache.set(file, exports);
    const filename = path.join(__dirname, '..', file);
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
      exports, window, Element, HTMLAnchorElement, URL, MutationObserver: class { constructor(callback) { observer = this; this.callback = callback; } observe() {} disconnect() { this.disconnected = true; } },
      require: name => {
        if (name === './last-viewed-card') return load('lib/last-viewed-card.ts');
        if (name === '../lib/return-highlight') return load('lib/return-highlight.ts');
        if (name === 'next/navigation') return { usePathname: () => window.location.pathname };
        if (name === 'react') return { useRef: () => ({ current: root }), useEffect: callback => effects.push(callback) };
        if (name === 'react/jsx-runtime') return { jsx: (tag, props) => ({ tag, props }) };
        throw new Error(name);
      },
    }, { filename }); return exports;
  }
  const api = load('lib/return-highlight.ts'); const component = load('components/return-highlight.tsx');
  return { api, root, values, window, HTMLAnchorElement,
    card(id) { return { dataset: { returnCard: id }, scrolls: [], removeAttribute(name) { if (name === 'data-last-viewed') delete this.dataset.lastViewed; }, scrollIntoView(options) { this.scrolls.push(options); } }; },
    render(props = {}) { effects = []; const result = component.ReturnHighlight({ scope: 'cards', ...props }); const cleanup = effects.map(callback => callback()).filter(Boolean); return { result, cleanup: () => cleanup.forEach(callback => callback()) }; },
    flush() { const work = [...frames.values()]; frames.clear(); work.forEach(callback => callback()); },
    mutate() { observer.callback(); }, fire(name) { listeners.get(name)?.forEach(callback => callback()); },
    reduce() { reduced = true; }, get observer() { return observer; },
    click(anchor, extra = {}) { return { button: 0, target: anchor, ...extra }; },
  };
}
test('last card is scoped by page and only the most recently opened list restores', () => {
  const h = harness(); h.api.rememberReturnedCard('books', 'one'); h.api.rememberReturnedCard('videos', 'two');
  assert.equal(h.api.readReturnedCard('/catalog', 'books'), null); assert.equal(h.api.readReturnedCard('/catalog/', 'videos'), 'two');
  assert.equal(h.api.readReturnedCard('/another/', 'videos'), null);
});
test('an asynchronously loaded card receives the return cue and nearest scrolling once', () => {
  const h = harness(); h.api.rememberReturnedCard('cards', 'two'); const screen = h.render();
  const card = h.card('two'); h.root.cards.push(card); h.mutate(); h.flush(); h.mutate(); h.flush();
  assert.equal(card.dataset.lastViewed, 'true'); assert.equal(card.scrolls.length, 1); assert.equal(card.scrolls[0].block, 'nearest'); screen.cleanup(); assert.equal(h.observer.disconnected, true);
});
test('back restores the session viewport after async loading without focus or highlight', () => {
  const h = harness();
  const first = h.card('/grammar/?lesson=one'), second = h.card('/grammar/?lesson=two');
  const offsets = [];
  h.window.history = { state: { route: 'roadmap' }, replaceState(state) { this.state = state; } };
  h.window.scrollBy = options => offsets.push(options.top);
  second.isConnected = true;
  second.getBoundingClientRect = () => ({ top: 470 });
  const list = h.render({ restorePosition: true });
  h.root.cards = [first, second];
  list.result.props.onClickCapture(h.click(new h.HTMLAnchorElement(second)));
  list.cleanup();
  h.root.cards = [];
  const returned = h.render({ restorePosition: true });
  assert.equal(h.window.history.state.route, 'roadmap');
  second.getBoundingClientRect = () => ({ top: 1320 });
  const options = [];
  second.focus = value => options.push(value.preventScroll);
  h.root.cards = [first, second];
  h.mutate(); h.flush(); h.mutate(); h.flush();
  assert.deepEqual(options, []);
  assert.deepEqual(offsets, [850]);
  assert.equal(first.dataset.lastViewed, undefined);
  assert.equal(second.dataset.lastViewed, undefined);
  assert.equal(second.scrolls.length, 0);
  returned.cleanup();
});
test('a replaced DOM card between load and animation frame still restores the current card', () => {
  const h = harness(); h.api.rememberReturnedCard('cards', 'one'); const removed = h.card('one'); h.root.cards = [removed]; const screen = h.render();
  const current = h.card('one'); h.root.cards = [current]; h.mutate(); h.flush(); h.flush();
  assert.equal(removed.dataset.lastViewed, undefined); assert.equal(current.dataset.lastViewed, 'true'); screen.cleanup();
});
test('opening a detail records the clicked card; closing its modal restores that card', () => {
  const h = harness(); const card = h.card('one'); h.root.cards = [card];
  const screen = h.render(); screen.result.props.onClickCapture(h.click(new h.HTMLAnchorElement(card)));
  assert.equal(card.dataset.lastViewed, undefined); screen.cleanup();
  const modal = h.render({ detailOpen: true }); h.flush(); assert.equal(card.dataset.lastViewed, undefined); modal.cleanup();
  const returned = h.render({ detailOpen: false }); h.flush(); assert.equal(card.dataset.lastViewed, 'true'); returned.cleanup();
});
test('back/forward and bfcache pageshow restore the latest card without retaining an older highlight', () => {
  const h = harness(); const one = h.card('one'), two = h.card('two'); h.root.cards = [one, two]; h.api.rememberReturnedCard('cards', 'one');
  const screen = h.render(); h.flush(); h.api.rememberReturnedCard('cards', 'two'); h.fire('popstate'); h.flush();
  assert.equal(one.dataset.lastViewed, undefined); assert.equal(two.dataset.lastViewed, 'true');
  h.fire('pageshow'); h.flush(); assert.equal(two.scrolls.length, 2); screen.cleanup();
});
test('new-tab, external and prevented clicks never replace the return card', () => {
  const h = harness(); const card = h.card('one'); h.root.cards = [card]; const screen = h.render();
  screen.result.props.onClickCapture(h.click(new h.HTMLAnchorElement(card), { ctrlKey: true }));
  screen.result.props.onClickCapture(h.click(new h.HTMLAnchorElement(card, 'https://external.test/')));
  screen.result.props.onClickCapture(h.click(new h.HTMLAnchorElement(card), { defaultPrevented: true }));
  assert.equal(h.api.readReturnedCard('/catalog/', 'cards'), null); screen.cleanup();
});
test('unrelated controls do not mark a viewed card; keyboard link activation still does', () => {
  const h = harness(); const card = h.card('one'); h.root.cards = [card]; const screen = h.render();
  screen.result.props.onClickCapture(h.click({})); assert.equal(h.api.readReturnedCard('/catalog/', 'cards'), null);
  screen.result.props.onClickCapture(h.click(new h.HTMLAnchorElement(card), { detail: 0 })); assert.equal(h.api.readReturnedCard('/catalog/', 'cards'), 'one'); screen.cleanup();
});
test('reduced motion uses instant scrolling and unmount cancels pending work', () => {
  const h = harness(); h.reduce(); const card = h.card('one'); h.root.cards = [card]; h.api.rememberReturnedCard('cards', 'one');
  let screen = h.render(); h.flush(); assert.equal(card.scrolls[0].behavior, 'auto'); screen.cleanup();
  screen = h.render(); screen.cleanup(); h.flush(); assert.equal(card.scrolls.length, 1);
});
test('filter/page restoration preserves page two and rejects malformed or unexpected values', () => {
  const { api } = harness(); const initial = { query: '', search: '', level: '', page: 0 };
  const restored = api.restoreListState(initial, JSON.stringify({ query: 'office', search: 'office', level: 'B1', page: 2, unknown: true }));
  assert.equal(restored.page, 2); assert.equal(restored.search, 'office'); assert.equal(restored.unknown, undefined);
  assert.equal(api.restoreListState(initial, '{broken').page, 0);
  assert.equal(api.restoreListState(initial, JSON.stringify({ page: -1, query: 'x'.repeat(101) })).page, 0);
  assert.equal(api.restoreListState(initial, JSON.stringify({ page: '2' })).page, 0);
});
test('blocked session storage never breaks list navigation or restoration', () => {
  const h = harness(); h.window.sessionStorage.getItem = () => { throw new Error('blocked'); }; h.window.sessionStorage.setItem = () => { throw new Error('blocked'); };
  assert.doesNotThrow(() => h.api.rememberReturnedCard('cards', 'one')); assert.equal(h.api.readReturnedCard('/catalog/', 'cards'), null);
  const screen = h.render(); h.flush(); screen.cleanup();
});
