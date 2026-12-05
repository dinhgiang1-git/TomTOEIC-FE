'use client';

export type AuthUser = { id: string; email: string; displayName: string };
type Tokens = { accessToken: string; expiresIn: number; user: AuthUser };
export const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080').replace(/\/$/, '');
export const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
let accessToken: string | null = null;
let refreshRequest: Promise<AuthUser | null> | null = null;
const listeners = new Set<(value: AuthUser | null) => void>();

function update(tokens: Tokens | null) {
  accessToken = tokens?.accessToken ?? null;
  const user = tokens?.user ?? null;
  listeners.forEach(listener => listener(user));
  return user;
}

async function request(path: string, body?: object) {
  const res = await fetch(`${apiUrl}/api/auth/${path}`, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.detail || 'Không thể kết nối tài khoản. Hãy thử lại.');
  }
  return res.status === 204 ? null : await res.json() as Tokens;
}

export const auth = {
  subscribe(listener: (value: AuthUser | null) => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  async login(email: string, password: string) { update(await request('login', { email, password })); },
  async register(email: string, password: string, displayName: string) { update(await request('register', { email, password, displayName })); },
  async google(idToken: string) { update(await request('google', { idToken })); },
  async logout() { await request('logout'); update(null); },
  refresh() {
    if (!refreshRequest) refreshRequest = request('refresh').then(update).catch(() => update(null)).finally(() => { refreshRequest = null; });
    return refreshRequest;
  },
  async me(): Promise<AuthUser | null> {
    if (!accessToken && !await auth.refresh()) return null;
    let res = await fetch(`${apiUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
    if (res.status === 401 && await auth.refresh()) {
      res = await fetch(`${apiUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
    }
    if (res.status === 401) return update(null);
    if (!res.ok) throw new Error('Chưa tải được tài khoản.');
    return await res.json() as AuthUser;
  },
};
