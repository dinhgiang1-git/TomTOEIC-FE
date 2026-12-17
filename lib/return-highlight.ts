import { readLastTopic, rememberLastTopic } from './last-viewed-card';
export function returnCardScope(pathname: string, scope: string) {
  return `return:${pathname.replace(/\/+$/, '') || '/'}:${scope}`;
}
export function rememberReturnedCard(scope: string, id: string) {
  if (typeof window !== 'undefined') {
    rememberLastTopic(returnCardScope(window.location.pathname, scope), id);
    rememberLastTopic(returnCardScope(window.location.pathname, 'active-list'), scope);
  }
}
export function readReturnedCard(pathname: string, scope: string) {
  const active = readLastTopic(returnCardScope(pathname, 'active-list'));
  return active && active !== scope ? null : readLastTopic(returnCardScope(pathname, scope));
}
export function restoreListState<T extends Record<string, string | number>>(
  initial: T,
  raw: string | null
): T {
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return initial;
    const result = { ...initial };
    for (const key of Object.keys(initial)) {
      const entry = value[key];
      const original = initial[key];
      if (typeof original === 'string' && typeof entry === 'string' && entry.length <= 100)
        result[key as keyof T] = entry as T[keyof T];
      if (typeof original === 'number' && Number.isInteger(entry) && entry >= 0 && entry <= 100000)
        result[key as keyof T] = entry as T[keyof T];
    }
    return result;
  } catch {
    return initial;
  }
}
