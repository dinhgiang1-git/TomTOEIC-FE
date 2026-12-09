const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Exercise the real API client with only its authenticated transport replaced.
function client(fetch) {
  const filename = path.join(__dirname, '../lib/support-api.ts');
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, URLSearchParams,
    require: name => {
      assert.equal(name, './auth');
      return { auth: { fetch } };
    },
  }, { filename });
  return exports;
}
const message = (id, time, body = id) => ({ id, createdAt: `2026-12-09T00:00:${time}.000Z`, sender: 'learner', body, image: null });

test('pagination uses the backend cursor and retains ascending page metadata', async () => {
  const page = { items: [message('older', '01')], hasMore: true, nextBefore: 'older' };
  const signal = new AbortController().signal;
  const api = client(async (url, init) => {
    const parsed = new URL(url, 'https://api.example.test');
    assert.equal(parsed.pathname, '/api/support/messages');
    assert.equal(parsed.searchParams.get('limit'), '30');
    assert.equal(parsed.searchParams.get('before'), '01CURSOR');
    assert.equal(init.signal, signal);
    return { ok: true, json: async () => page };
  });
  assert.equal(await api.loadSupportMessages(signal, '01CURSOR'), page);
});

test('a delayed polling result preserves a newly sent message and older history', () => {
  const api = client(() => { throw new Error('unexpected network'); });
  const current = [message('a', '01'), message('b', '02'), message('d', '04')];
  const merged = api.mergeSupportMessages(current, [message('c', '03'), message('b', '02', 'updated')]);
  assert.equal(merged.map(item => item.id).join(','), 'a,b,c,d');
  assert.equal(merged.find(item => item.id === 'b').body, 'updated');
  assert.equal(current[1].body, 'b');
});

test('send preserves idempotency across a transport retry and sends no identity fields', async () => {
  const saved = message('saved', '04');
  const calls = [];
  const api = client(async (url, init) => {
    calls.push({ url, init });
    if (calls.length === 1) throw new Error('connection lost after write');
    return { ok: true, json: async () => saved };
  });
  const draft = { body: 'Hello', image: null, requestId: 'e918ec0a-9485-4cb7-b5f7-d531c49f6478', userId: 'forged', sender: 'support' };
  const signal = new AbortController().signal;
  await assert.rejects(api.sendSupportMessage(draft, signal));
  assert.equal(await api.sendSupportMessage(draft, signal), saved);
  assert.equal(calls[0].init.body, calls[1].init.body);
  assert.equal(calls[1].url, '/api/support/messages');
  assert.equal(calls[1].init.method, 'POST');
  assert.equal(calls[1].init.signal, signal);
  assert.deepEqual(JSON.parse(calls[1].init.body), { body: 'Hello', image: null, requestId: draft.requestId });
});

test('auth, conflict and validation errors are not presented as successful messages', async () => {
  for (const status of [400, 401, 409, 500]) {
    const api = client(async () => ({ ok: false, status, json: () => { throw new Error('must not parse failure as message'); } }));
    const signal = new AbortController().signal;
    await assert.rejects(api.loadSupportMessages(signal));
    await assert.rejects(api.sendSupportMessage({ body: 'Hello', image: null, requestId: 'same-key' }, signal));
  }
});
