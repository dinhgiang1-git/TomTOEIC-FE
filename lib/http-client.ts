'use client';

import { apiUrl, auth } from './auth';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export type HttpAuthMode = 'public' | 'learning' | 'private';

export type HttpRequestOptions = {
  authMode?: HttpAuthMode;
  method?: string;
  body?: object;
  signal?: AbortSignal;
  timeoutMs?: number;
  credentials?: RequestCredentials;
  headers?: Record<string, string>;
  fallbackError?: (status: number) => string;
};

export async function httpRequest<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 20000;
  const signal = options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);
  const headers =
    options.body || options.headers
      ? { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
      : undefined;
  const init: RequestInit = {
    method: options.method ?? 'GET',
    cache: 'no-store',
    signal,
    ...(options.credentials ? { credentials: options.credentials } : {}),
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  };

  const mode = options.authMode ?? 'public';
  const response =
    mode === 'private'
      ? await auth.fetch(path, init)
      : mode === 'learning'
        ? await auth.learning(path, init)
        : await fetch(`${apiUrl}${path}`, init);

  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const detail =
      typeof problem?.detail === 'string' && problem.detail.trim()
        ? problem.detail
        : options.fallbackError
          ? options.fallbackError(response.status)
          : `Không tải được dữ liệu (${response.status}).`;
    throw new ApiError(response.status, detail);
  }

  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}
