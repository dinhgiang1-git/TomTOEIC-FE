'use client';

import { useCallback, useEffect, useState } from 'react';
import { vocabularyRequest } from '../lib/vocabulary-api';

export function useApiResource<T>(path: string | null, authenticated = false, identity = '') {
  const key = `${identity}:${path}`;
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ key: string; data?: T; error?: Error }>({ key: '' });
  const retry = useCallback(() => setVersion(value => value + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState({ key });
    vocabularyRequest<T>(path, { private: authenticated, signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setState({ key, data });
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ key, error });
      });
    return () => controller.abort();
  }, [path, key, authenticated, version]);
  return {
    data: state.key === key ? state.data : undefined,
    error: state.key === key ? state.error : undefined,
    loading: Boolean(path) && (state.key !== key || (!state.data && !state.error)),
    retry,
  };
}
