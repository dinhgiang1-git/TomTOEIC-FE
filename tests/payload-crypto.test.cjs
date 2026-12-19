const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ts = require('typescript');

const subtle = crypto.webcrypto.subtle;

function loadPayloadCrypto() {
  const exports = {};
  const source = fs.readFileSync(path.join(__dirname, '../lib/payload-crypto.ts'), 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(transpiled, {
    exports,
    URL,
    Headers,
    Request,
    Response,
    AbortSignal,
    DOMException,
    TextEncoder,
    Uint8Array,
    ArrayBuffer,
    btoa: str => Buffer.from(str, 'binary').toString('base64'),
    atob: b64 => Buffer.from(b64, 'base64').toString('binary'),
    process: { env: {} },
    require: name => {
      if (name === './auth') return { apiUrl: 'http://localhost:2929' };
      throw new Error('Unexpected require: ' + name);
    },
  });
  return exports;
}

async function createMockEncryptedBackend() {
  const sessions = new Map();
  let handshakeCount = 0;

  async function encrypt(sessionId, jsonObject) {
    const key = sessions.get(sessionId);
    const iv = crypto.randomBytes(12);
    const plaintext = Buffer.from(JSON.stringify(jsonObject), 'utf8');
    const cipherBuf = await subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: Buffer.from(sessionId, 'utf8'),
        tagLength: 128,
      },
      key,
      plaintext
    );
    const packet = new Uint8Array(1 + 12 + cipherBuf.byteLength);
    packet[0] = 0x01;
    packet.set(iv, 1);
    packet.set(new Uint8Array(cipherBuf), 13);
    return packet;
  }

  const nativeFetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const headers = new Headers(init.headers);

    if (url.endsWith('/api/security/handshake')) {
      handshakeCount++;
      const { clientPublicKey } = JSON.parse(init.body);
      const clientPub = await subtle.importKey(
        'spki',
        Buffer.from(clientPublicKey, 'base64'),
        { name: 'ECDH', namedCurve: 'P-256' },
        false,
        []
      );
      const serverPair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, [
        'deriveBits',
      ]);
      const sharedBits = await subtle.deriveBits(
        { name: 'ECDH', public: clientPub },
        serverPair.privateKey,
        256
      );
      const salt = crypto.randomBytes(16);
      const sessionId = crypto.randomBytes(18).toString('base64url');
      const hkdfBase = await subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
      const aesKey = await subtle.deriveKey(
        {
          name: 'HKDF',
          hash: 'SHA-256',
          salt,
          info: Buffer.from('tomtoeic-payload-v1:' + sessionId, 'utf8'),
        },
        hkdfBase,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
      sessions.set(sessionId, aesKey);
      const serverSpki = Buffer.from(await subtle.exportKey('spki', serverPair.publicKey)).toString(
        'base64'
      );
      return new Response(
        JSON.stringify({
          sessionId,
          serverPublicKey: serverSpki,
          salt: salt.toString('base64'),
          expiresAt: Date.now() + 30 * 60_000,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.startsWith('http://localhost:2929/api/')) {
      const sid = headers.get('X-Payload-Session');
      const accept = headers.get('X-Payload-Accept');
      assert.equal(accept, 'enc-v1');
      if (!sid || !sessions.has(sid)) {
        return new Response(JSON.stringify({ detail: 'Session key expired' }), {
          status: 428,
          headers: {
            'content-type': 'application/json',
            'X-Payload-Session-Expired': '1',
          },
        });
      }
      const packet = await encrypt(sid, { ok: true, secret: 'TOEIC-DATA-42' });
      return new Response(packet, {
        status: 200,
        headers: {
          'content-type': 'application/octet-stream',
          'X-Payload-Encrypted': '1',
        },
      });
    }

    return new Response('static-asset', { status: 200, headers: { 'content-type': 'text/plain' } });
  };

  return {
    nativeFetch,
    expireAllSessions: () => sessions.clear(),
    getHandshakeCount: () => handshakeCount,
  };
}

test('createPayloadCryptoFetch performs single ECDH handshake and transparently decrypts AES-256-GCM JSON', async () => {
  const { createPayloadCryptoFetch } = loadPayloadCrypto();
  const backend = await createMockEncryptedBackend();
  const secureFetch = createPayloadCryptoFetch(
    backend.nativeFetch,
    'http://localhost:2929',
    'http://localhost:3000',
    subtle
  );

  const [r1, r2] = await Promise.all([
    secureFetch('http://localhost:2929/api/exams/samples/1'),
    secureFetch('http://localhost:2929/api/vocabulary/collections'),
  ]);

  assert.equal(backend.getHandshakeCount(), 1);
  assert.equal(r1.headers.get('X-Payload-Encrypted'), null);
  assert.deepEqual(await r1.json(), { ok: true, secret: 'TOEIC-DATA-42' });
  assert.deepEqual(await r2.json(), { ok: true, secret: 'TOEIC-DATA-42' });
});

test('createPayloadCryptoFetch automatically re-handshakes and retries on 428 expired session', async () => {
  const { createPayloadCryptoFetch } = loadPayloadCrypto();
  const backend = await createMockEncryptedBackend();
  const secureFetch = createPayloadCryptoFetch(
    backend.nativeFetch,
    'http://localhost:2929',
    'http://localhost:3000',
    subtle
  );

  const first = await secureFetch('http://localhost:2929/api/exams/samples/2');
  assert.deepEqual(await first.json(), { ok: true, secret: 'TOEIC-DATA-42' });
  assert.equal(backend.getHandshakeCount(), 1);

  backend.expireAllSessions();

  const second = await secureFetch('http://localhost:2929/api/exams/samples/2');
  assert.equal(second.status, 200);
  assert.deepEqual(await second.json(), { ok: true, secret: 'TOEIC-DATA-42' });
  assert.equal(backend.getHandshakeCount(), 2);
});

test('createPayloadCryptoFetch leaves static assets and external origins untouched', async () => {
  const { createPayloadCryptoFetch } = loadPayloadCrypto();
  const backend = await createMockEncryptedBackend();
  const secureFetch = createPayloadCryptoFetch(
    backend.nativeFetch,
    'http://localhost:2929',
    'http://localhost:3000',
    subtle
  );

  const asset = await secureFetch('/sounds/answer-correct.wav');
  assert.equal(await asset.text(), 'static-asset');
  assert.equal(backend.getHandshakeCount(), 0);
});

test('DevToolsGuard always bypasses OWNER role and removes plaintext sample-toeic JSON files from webapp', () => {
  const guardSource = fs.readFileSync(
    path.join(__dirname, '../components/devtools-guard.tsx'),
    'utf8'
  );
  assert.match(guardSource, /user\?\.role === 'OWNER'/);
  assert.match(guardSource, /installPayloadCryptoFetch\(\)/);
  assert.match(guardSource, /isEditableTarget/);
  assert.equal(fs.existsSync(path.join(__dirname, '../components/sample-toeic.json')), false);
  for (let i = 2; i <= 10; i++) {
    assert.equal(
      fs.existsSync(path.join(__dirname, `../components/sample-toeic-${i}.json`)),
      false
    );
  }
});
