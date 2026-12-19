'use client';

import { apiUrl } from './auth';

export const PAYLOAD_SESSION_HEADER = 'X-Payload-Session';
export const PAYLOAD_ACCEPT_HEADER = 'X-Payload-Accept';
export const PAYLOAD_ACCEPT_V1 = 'enc-v1';
export const PAYLOAD_ENCRYPTED_HEADER = 'X-Payload-Encrypted';
export const PAYLOAD_SESSION_EXPIRED_HEADER = 'X-Payload-Session-Expired';

const PROTOCOL_VERSION = 0x01;
const IV_LENGTH = 12;
const INFO_PREFIX = 'tomtoeic-payload-v1:';
const REFRESH_MARGIN_MS = 60_000;
const HANDSHAKE_TIMEOUT_MS = 10_000;

type SessionState = {
  sessionId: string;
  aesKey: CryptoKey;
  expiresAt: number;
};

type HandshakePayload = {
  sessionId: string;
  serverPublicKey: string;
  salt: string;
  expiresAt: number;
};

const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function getSubtle(): SubtleCrypto | null {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || typeof subtle.generateKey !== 'function' || typeof subtle.decrypt !== 'function') {
    return null;
  }
  return subtle;
}

export async function deriveSessionAesKey(
  subtle: SubtleCrypto,
  clientPrivateKey: CryptoKey,
  serverPublicKeyBase64: string,
  saltBase64: string,
  sessionId: string
): Promise<CryptoKey> {
  const serverPublicKey = await subtle.importKey(
    'spki',
    fromBase64(serverPublicKeyBase64),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const sharedBits = await subtle.deriveBits(
    { name: 'ECDH', public: serverPublicKey },
    clientPrivateKey,
    256
  );
  const hkdfBaseKey = await subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: fromBase64(saltBase64),
      info: encoder.encode(INFO_PREFIX + sessionId),
    },
    hkdfBaseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
}

export async function decryptPayloadPacket(
  subtle: SubtleCrypto,
  aesKey: CryptoKey,
  sessionId: string,
  packetBuffer: ArrayBuffer
): Promise<ArrayBuffer> {
  const packet = new Uint8Array(packetBuffer);
  if (packet.byteLength <= 1 + IV_LENGTH + 16 || packet[0] !== PROTOCOL_VERSION) {
    throw new Error('Dữ liệu mã hóa không hợp lệ.');
  }
  const iv = packet.slice(1, 1 + IV_LENGTH);
  const ciphertext = packet.slice(1 + IV_LENGTH);
  return subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: encoder.encode(sessionId),
      tagLength: 128,
    },
    aesKey,
    ciphertext
  );
}

function resolveRequestUrl(input: RequestInfo | URL, baseOrigin: string): URL | null {
  try {
    if (typeof input === 'string') return new URL(input, baseOrigin);
    if (input instanceof URL) return input;
    return new URL(input.url, baseOrigin);
  } catch {
    return null;
  }
}

function shouldEncryptRequest(url: URL, targetApiOrigin: string): boolean {
  if (url.origin !== targetApiOrigin) return false;
  if (!url.pathname.startsWith('/api/')) return false;
  if (url.pathname === '/api/security/handshake') return false;
  if (url.pathname === '/api/health') return false;
  if (url.pathname.startsWith('/api/billing/webhooks/')) return false;
  return true;
}

function withAbort<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () =>
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      value => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      err => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

export function createPayloadCryptoFetch(
  nativeFetch: typeof fetch,
  targetApiBase: string,
  baseOrigin: string,
  subtleOverride?: SubtleCrypto | null
): typeof fetch {
  const targetOrigin = new URL(targetApiBase || baseOrigin, baseOrigin).origin;
  const handshakeUrl = `${targetApiBase.replace(/\/+$/, '')}/api/security/handshake`;
  let session: SessionState | null = null;
  let inflightHandshake: Promise<SessionState | null> | null = null;

  async function performHandshake(subtle: SubtleCrypto): Promise<SessionState | null> {
    try {
      const keyPair = await subtle.generateKey(
        { name: 'ECDH', namedCurve: 'P-256' },
        false,
        ['deriveBits']
      );
      const spki = await subtle.exportKey('spki', keyPair.publicKey);
      const res = await nativeFetch(handshakeUrl, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientPublicKey: toBase64(new Uint8Array(spki)) }),
        signal:
          typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
            ? AbortSignal.timeout(HANDSHAKE_TIMEOUT_MS)
            : undefined,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as HandshakePayload;
      if (!data?.sessionId || !data.serverPublicKey || !data.salt) return null;
      const aesKey = await deriveSessionAesKey(
        subtle,
        keyPair.privateKey,
        data.serverPublicKey,
        data.salt,
        data.sessionId
      );
      const next: SessionState = {
        sessionId: data.sessionId,
        aesKey,
        expiresAt: Number(data.expiresAt) || Date.now() + 25 * 60_000,
      };
      session = next;
      return next;
    } catch {
      return null;
    }
  }

  async function ensureSession(subtle: SubtleCrypto, forceRefresh = false): Promise<SessionState | null> {
    if (!forceRefresh && session && session.expiresAt - REFRESH_MARGIN_MS > Date.now()) {
      return session;
    }
    if (forceRefresh) {
      session = null;
    }
    if (!inflightHandshake) {
      inflightHandshake = performHandshake(subtle).finally(() => {
        inflightHandshake = null;
      });
    }
    return inflightHandshake;
  }

  function mergeHeaders(input: RequestInfo | URL, init: RequestInit | undefined, active: SessionState): Headers {
    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined)
    );
    headers.set(PAYLOAD_SESSION_HEADER, active.sessionId);
    headers.set(PAYLOAD_ACCEPT_HEADER, PAYLOAD_ACCEPT_V1);
    return headers;
  }

  async function decryptResponse(
    subtle: SubtleCrypto,
    active: SessionState,
    response: Response
  ): Promise<Response> {
    if (response.headers.get(PAYLOAD_ENCRYPTED_HEADER) !== '1') {
      return response;
    }
    const encryptedBuffer = await response.arrayBuffer();
    const plaintext = await decryptPayloadPacket(subtle, active.aesKey, active.sessionId, encryptedBuffer);
    const headers = new Headers(response.headers);
    headers.delete(PAYLOAD_ENCRYPTED_HEADER);
    headers.delete('content-length');
    headers.delete('content-encoding');
    headers.set('content-type', 'application/json; charset=utf-8');
    return new Response(plaintext, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return async function secureFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const subtle = subtleOverride !== undefined ? subtleOverride : getSubtle();
    if (!subtle) {
      return nativeFetch(input, init);
    }

    const url = resolveRequestUrl(input, baseOrigin);
    if (!url || !shouldEncryptRequest(url, targetOrigin)) {
      return nativeFetch(input, init);
    }

    const callerSignal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    let active = await withAbort(ensureSession(subtle, false), callerSignal);
    if (!active) {
      return nativeFetch(input, init);
    }

    const sendWithSession = (current: SessionState) => {
      const headers = mergeHeaders(input, init, current);
      if (input instanceof Request) {
        return nativeFetch(new Request(input.clone(), { ...init, headers }));
      }
      return nativeFetch(input, { ...init, headers });
    };

    let response = await sendWithSession(active);
    if (
      response.status === 428 &&
      response.headers.get(PAYLOAD_SESSION_EXPIRED_HEADER) === '1'
    ) {
      active = await withAbort(ensureSession(subtle, true), callerSignal);
      if (active) {
        response = await sendWithSession(active);
      }
    }

    if (active && response.headers.get(PAYLOAD_ENCRYPTED_HEADER) === '1') {
      return decryptResponse(subtle, active, response);
    }
    return response;
  };
}

let installed = false;

export function installPayloadCryptoFetch(): void {
  if (installed || typeof window === 'undefined' || typeof globalThis.fetch !== 'function') {
    return;
  }
  if (process.env.NEXT_PUBLIC_PAYLOAD_ENCRYPTION === 'false') {
    return;
  }
  if (!getSubtle()) {
    return;
  }
  installed = true;
  const nativeFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = createPayloadCryptoFetch(nativeFetch, apiUrl, window.location.origin);
}
