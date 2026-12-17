'use client';

import { resolveApiOrigin } from './api-origin';

export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  role: 'USER' | 'ADMIN' | 'OWNER' | 'EDITOR' | 'SUPPORT';
};
export type AdminOverview = {
  accounts: { total: number; newThisWeek: number; google: number; deactivated: number };
  signedIn: number;
  recent: {
    id: string;
    displayName: string;
    email: string;
    role: AuthUser['role'];
    createdAt: string;
    status: 'ACTIVE' | 'DEACTIVATED';
  }[];
};
type Tokens = { accessToken: string; expiresIn: number; user: AuthUser };
export const apiUrl = resolveApiOrigin(
  process.env.NEXT_PUBLIC_API_URL,
  process.env.NODE_ENV,
  typeof window === 'undefined' ? undefined : window.location
);
type AuthProviders = { googleEnabled: boolean; googleClientId: string };

class AuthHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let accessToken: string | null = null;
let currentUser: AuthUser | null = null;
let refreshRequest: Promise<AuthUser | null> | null = null;
const listeners = new Set<(value: AuthUser | null) => void>();

function userFieldsChanged(prev: AuthUser | null, next: AuthUser): boolean {
  if (!prev) return true;
  return (
    prev.id !== next.id ||
    prev.displayName !== next.displayName ||
    prev.role !== next.role ||
    (prev.avatarUrl ?? null) !== (next.avatarUrl ?? null) ||
    prev.email !== next.email
  );
}

function update(tokens: Tokens | null) {
  accessToken = tokens?.accessToken ?? null;
  currentUser = tokens?.user ?? null;
  listeners.forEach(listener => listener(currentUser));
  return currentUser;
}

async function request(path: string, body?: object, authenticated = false, signal?: AbortSignal) {
  const res = await fetch(`${apiUrl}/api/auth/${path}`, {
    method: 'POST',
    credentials: 'include',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(authenticated && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new AuthHttpError(
      res.status,
      error?.detail || 'Không thể kết nối tài khoản. Hãy thử lại.'
    );
  }
  return res.status === 204 ? null : ((await res.json()) as Tokens);
}

export const auth = {
  async learning(path: string, init: RequestInit = {}): Promise<Response> {
    if (refreshRequest) await refreshRequest;
    if (accessToken) return auth.fetch(path, init);
    const response = await fetch(apiUrl + path, { ...init, cache: 'no-store' });
    if (response.status === 403 && (accessToken || (await auth.refresh())))
      return auth.fetch(path, init);
    return response;
  },
  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    if (!accessToken && !(await auth.refresh()))
      throw new Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
    const load = () =>
      fetch(`${apiUrl}${path}`, {
        ...init,
        cache: 'no-store',
        headers: {
          ...Object.fromEntries(new Headers(init.headers)),
          Authorization: `Bearer ${accessToken}`,
        },
      });
    let response = await load();
    if (response.status === 401) {
      if (await auth.refresh()) response = await load();
      if (response.status === 401) update(null);
    }
    return response;
  },
  async providers(): Promise<AuthProviders> {
    const res = await fetch(`${apiUrl}/api/auth/providers`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error('Chưa tải được phương thức đăng nhập.');
    return (await res.json()) as AuthProviders;
  },
  subscribe(listener: (value: AuthUser | null) => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  async login(email: string, password: string) {
    update(await request('login', { email, password }));
  },
  async register(email: string, password: string, displayName: string) {
    update(await request('register', { email, password, displayName }));
  },
  async google(idToken: string) {
    update(await request('google', { idToken }));
  },
  async logout() {
    try {
      await request('logout');
    } finally {
      update(null);
    }
  },
  async setPassword(password: string, currentPassword: string) {
    if (!(await auth.refresh())) throw new Error('Hãy đăng nhập lại để đặt mật khẩu.');
    await request('password', { password, currentPassword }, true);
  },
  async deactivate() {
    if (!(await auth.refresh())) throw new Error('Hãy đăng nhập lại để quản lý tài khoản.');
    await request('deactivate', undefined, true);
    update(null);
  },
  refresh() {
    if (!refreshRequest) {
      refreshRequest = request('refresh', undefined, false, AbortSignal.timeout(5000))
        .then(update)
        .catch(error => {
          if (error instanceof AuthHttpError && (error.status === 401 || error.status === 403)) {
            return update(null);
          }
          // Preserve existing auth state on transient network failures or timeouts.
          return currentUser;
        })
        .finally(() => {
          refreshRequest = null;
        });
    }
    return refreshRequest;
  },
  async me(): Promise<AuthUser | null> {
    if (!accessToken && !(await auth.refresh())) return null;
    let res = await fetch(`${apiUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (res.status === 401 && (await auth.refresh())) {
      res = await fetch(`${apiUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
    }
    if (res.status === 401) return update(null);
    if (!res.ok) throw new Error('Chưa tải được tài khoản.');
    const user = (await res.json()) as AuthUser;
    if (userFieldsChanged(currentUser, user)) {
      currentUser = user;
      listeners.forEach(listener => listener(user));
    }
    return user;
  },
  async adminOverview(signal: AbortSignal, page = 0): Promise<AdminOverview | null> {
    if (!accessToken && !(await auth.refresh())) return null;
    const load = () =>
      fetch(`${apiUrl}/api/admin/overview?page=${page}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
        signal,
      });
    let res = await load();
    if (res.status === 401 && (await auth.refresh())) res = await load();
    if (res.status === 403 || res.status === 401) return null;
    if (!res.ok) throw new Error('Chưa tải được dữ liệu quản trị.');
    return (await res.json()) as AdminOverview;
  },
};
