const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');

function transpileAndLoad(relPath, customRequire = require, globals = {}) {
  const filename = path.join(__dirname, '..', relPath);
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(
    code,
    {
      exports,
      require: customRequire,
      AbortController,
      AbortSignal,
      URL,
      URLSearchParams,
      Date,
      Set,
      Map,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      ...globals,
    },
    { filename },
  );
  return exports;
}

function createReactHarness() {
  const states = [];
  const effects = [];
  let cursor = 0;
  const react = {
    ...React,
    useState(initial) {
      const i = cursor++;
      if (!(i in states)) states[i] = typeof initial === 'function' ? initial() : initial;
      return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }];
    },
    useRef(initial) {
      const i = cursor++;
      return states[i] ?? (states[i] = { current: initial });
    },
    useCallback(fn) {
      return fn;
    },
    useMemo(fn) {
      return fn();
    },
    useEffect(fn, deps) {
      const i = cursor++;
      const prev = states[i];
      if (!prev || !deps || deps.some((d, j) => d !== prev.deps?.[j])) {
        effects.push(() => {
          prev?.cleanup?.();
          states[i] = { deps, cleanup: fn() };
        });
      }
    },
    useLayoutEffect(fn, deps) {
      return react.useEffect(fn, deps);
    },
    useId() {
      return 'test-id';
    },
  };
  return {
    react,
    render(fn) {
      cursor = 0;
      const tree = fn();
      while (effects.length) effects.shift()();
      return tree;
    },
    dispose() {
      for (const s of states) s?.cleanup?.();
    },
  };
}

test('usePageTitle applies page title with SITE_TITLE and resets on unmount', () => {
  const h = createReactHarness();
  const doc = { title: '' };
  const mod = transpileAndLoad(
    'components/ui-text.tsx',
    name => {
      if (name === 'react') return h.react;
      if (name === 'react/jsx-runtime') return require(name);
      if (name.endsWith('preferences-provider')) return { usePreferences: () => ({ ui: k => k }) };
      return require(name);
    },
    { document: doc },
  );

  assert.equal(mod.formatPageTitle('Luyện nghe'), `Luyện nghe — ${mod.SITE_TITLE}`);
  assert.equal(mod.formatPageTitle(''), mod.SITE_TITLE);
  assert.equal(mod.formatPageTitle(undefined), mod.SITE_TITLE);
  assert.equal(mod.formatPageTitle(mod.SITE_TITLE), mod.SITE_TITLE);

  h.render(() => {
    mod.usePageTitle('Thi thử TOEIC');
    return null;
  });
  assert.equal(doc.title, `Thi thử TOEIC — ${mod.SITE_TITLE}`);

  h.dispose();
  assert.equal(doc.title, mod.SITE_TITLE);
});

test('every Server Component app/**/page.tsx exports non-empty metadata or generateMetadata', () => {
  const appDir = path.join(__dirname, '..', 'app');
  const pages = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === 'page.tsx') pages.push(full);
    }
  }
  walk(appDir);
  assert.ok(pages.length >= 25);

  for (const pagePath of pages) {
    const src = fs.readFileSync(pagePath, 'utf8');
    if (/^\s*['"]use client['"]/.test(src)) continue;
    const hasMetadata =
      /export\s+const\s+metadata\s*:\s*Metadata\s*=\s*\{/.test(src) ||
      /export\s+(?:async\s+)?function\s+generateMetadata\b/.test(src) ||
      /export\s*\{[^}]*\bmetadata\b[^}]*\}\s*from\b/.test(src);
    assert.ok(hasMetadata, `Missing metadata export in ${path.relative(appDir, pagePath)}`);
    assert.doesNotMatch(src, /export\s+const\s+metadata\s*:\s*Metadata\s*=\s*\{\s*\}\s*;/, `Empty metadata in ${path.relative(appDir, pagePath)}`);
  }
});

test('useEntitlement deduplicates concurrent /api/billing/me calls across multiple consumers', async () => {
  let billingCalls = 0;
  let resolveBilling;
  const h1 = createReactHarness();
  const h2 = createReactHarness();

  const billingMock = {
    loadBillingMe: () => {
      billingCalls += 1;
      return new Promise(resolve => {
        resolveBilling = () => resolve({ entitlement: { tier: 'PRO', activeUntil: null }, usage: undefined });
      });
    },
    subscribeBillingChanged: () => () => {},
  };

  let activeReact = h1.react;
  const reactProxy = new Proxy({}, { get: (_, prop) => activeReact[prop] });
  const mod = transpileAndLoad(
    'components/use-entitlement.ts',
    name => {
      if (name === 'react') return reactProxy;
      if (name.endsWith('billing-api')) return billingMock;
      return require(name);
    },
    { window: { setTimeout, clearTimeout } },
  );

  mod.resetEntitlementStore();
  let state1, state2;
  activeReact = h1.react;
  h1.render(() => { state1 = mod.useEntitlementState('user-1'); return null; });
  activeReact = h2.react;
  h2.render(() => { state2 = mod.useEntitlementState('user-1'); return null; });

  assert.equal(billingCalls, 1, 'Two mounted consumers must share one /api/billing/me request');
  assert.equal(state1.loading, true);
  assert.equal(state2.loading, true);

  resolveBilling();
  await new Promise(resolve => setImmediate(resolve));

  activeReact = h1.react;
  h1.render(() => { state1 = mod.useEntitlementState('user-1'); return null; });
  activeReact = h2.react;
  h2.render(() => { state2 = mod.useEntitlementState('user-1'); return null; });

  assert.equal(billingCalls, 1);
  assert.equal(state1.entitlement?.tier, 'PRO');
  assert.equal(state2.entitlement?.tier, 'PRO');

  h1.dispose();
  h2.dispose();
  mod.resetEntitlementStore();
});

test('SupportChat skips /api/support/unread polling while open and pauses timers when document is hidden', async () => {
  const h = createReactHarness();
  const unreadCalls = [];
  const messageCalls = [];
  const intervals = new Map();
  let intervalId = 0;
  const visibilityListeners = new Set();
  const doc = {
    hidden: false,
    addEventListener(type, fn) { if (type === 'visibilitychange') visibilityListeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'visibilitychange') visibilityListeners.delete(fn); },
  };
  const win = {
    setInterval(fn) { const id = ++intervalId; intervals.set(id, fn); return id; },
    clearInterval(id) { intervals.delete(id); },
  };

  const api = transpileAndLoad(
    'components/support-chat.tsx',
    name => {
      if (name === 'react') return h.react;
      if (name === 'react/jsx-runtime') return require(name);
      if (name === 'next/link') return { default: () => null };
      if (name.endsWith('preferences-provider')) return { usePreferences: () => ({ t: { login: 'Login' }, ui: k => k, preferences: { language: 'vi' } }) };
      if (name.endsWith('ui-variants')) return { cx: (...args) => args.filter(Boolean).join(' ') };
      if (name.endsWith('ui/button')) return { Button: () => null };
      if (name.endsWith('support-api')) {
        return {
          supportRequest: async url => { unreadCalls.push(url); return { unreadCount: 2 }; },
          loadSupportMessages: async () => { messageCalls.push('messages'); return { items: [], hasMore: false }; },
          markSupportRead: async () => {},
          mergeSupportMessages: (a, b) => [...a, ...b],
          sendSupportMessage: async () => ({}),
        };
      }
      return new Proxy({}, { get: () => () => null });
    },
    {
      document: doc,
      window: win,
      setInterval: win.setInterval,
      clearInterval: win.clearInterval,
    },
  );

  // Closed & visible -> polls /api/support/unread
  let props = { userId: 'u1', open: false };
  h.render(() => api.SupportChat(props));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(unreadCalls.length, 1);
  assert.equal(messageCalls.length, 0);
  assert.equal(intervals.size, 1);

  // Tab hidden -> interval cleared, no polling while hidden
  doc.hidden = true;
  for (const fn of visibilityListeners) fn();
  assert.equal(intervals.size, 0);

  // Tab visible again -> resumes polling immediately
  doc.hidden = false;
  for (const fn of visibilityListeners) fn();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(unreadCalls.length, 2);
  assert.equal(intervals.size, 1);

  // Chat opened -> stops polling /api/support/unread and polls /messages instead
  props = { userId: 'u1', open: true };
  h.render(() => api.SupportChat(props));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(unreadCalls.length, 2);
  assert.equal(messageCalls.length, 1);
  assert.equal(intervals.size, 1);

  h.dispose();
  assert.equal(intervals.size, 0);
});

test('upgrade-plans validates https checkoutUrl and wraps localStorage access safely', () => {
  const throwingStorage = {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('QuotaExceededError'); },
    removeItem() { throw new Error('SecurityError'); },
  };
  const mod = transpileAndLoad(
    'components/upgrade-plans.tsx',
    name => {
      if (name === 'react' || name === 'react/jsx-runtime') return require(name);
      return new Proxy({}, { get: () => () => null });
    },
    { window: { localStorage: throwingStorage } },
  );

  assert.equal(mod.isSafeCheckoutUrl('https://pay.payos.vn/web/abc123'), true);
  assert.equal(mod.isSafeCheckoutUrl('https://checkout.example.com/pay?id=1'), true);
  assert.equal(mod.isSafeCheckoutUrl('http://pay.payos.vn/web/abc123'), false);
  assert.equal(mod.isSafeCheckoutUrl('javascript:alert(1)'), false);
  assert.equal(mod.isSafeCheckoutUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(mod.isSafeCheckoutUrl(''), false);
  assert.equal(mod.isSafeCheckoutUrl(null), false);
  assert.equal(mod.isSafeCheckoutUrl(undefined), false);

  assert.doesNotThrow(() => mod.writePendingRef('FRIEND10'));
  assert.equal(mod.readPendingRef(), '');
  assert.doesNotThrow(() => mod.clearPendingRef());
});

test('sample-exam storageKey falls back to guest instead of undefined', () => {
  const mod = transpileAndLoad(
    'components/sample-exam.tsx',
    name => {
      if (name === 'react' || name === 'react/jsx-runtime') return require(name);
      return new Proxy({}, { get: () => () => null });
    },
  );
  assert.equal(mod.storageKey(1, undefined), 'sample-toeic-1:v1:guest');
  assert.equal(mod.storageKey(1, null), 'sample-toeic-1:v1:guest');
  assert.equal(mod.storageKey(1, ''), 'sample-toeic-1:v1:guest');
  assert.equal(mod.storageKey(1, 'user-42'), 'sample-toeic-1:v1:user-42');
});
