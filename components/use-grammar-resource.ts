'use client';

import { useCallback, useEffect, useState } from 'react';
import { grammarRequest } from '../lib/grammar-api';

const grammarCache = new Map<string, unknown>();

export function useGrammarResource<T>(
  path: string | null,
  loader: (path: string, signal: AbortSignal) => Promise<T> = grammarRequest,
  cache = true
) {
  const [version, setVersion] = useState(0);
  const cached = cache && path ? (grammarCache.get(path) as T | undefined) : undefined;
  const [state, setState] = useState<{ path: string; data?: T; error?: Error }>({ path: '' });
  const retry = useCallback(() => {
    if (path) grammarCache.delete(path);
    setVersion(value => value + 1);
  }, [path]);
  useEffect(() => {
    if (!path) return;
    if (cache && version === 0 && grammarCache.has(path)) {
      setState({ path, data: grammarCache.get(path) as T });
      return;
    }
    const controller = new AbortController();
    setState(current => (current.path === path ? current : { path }));
    loader(path, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          if (cache) grammarCache.set(path, data);
          setState({ path, data });
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ path, error });
      });
    return () => controller.abort();
  }, [path, loader, version, cache]);
  const data = state.path === path ? state.data : cached;
  return { data, error: state.path === path ? state.error : undefined, retry };
}
