'use client';
import { useEffect, useState } from 'react';
import { listeningRequest } from '../../lib/listening-api';
export function useListeningResource<T>(path: string | null) {
  const [retryIndex, setRetry] = useState(0);
  const [state, setState] = useState<{ path: string; data?: T; error?: Error }>({ path: '' });
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState({ path });
    listeningRequest<T>(path, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setState({ path, data });
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ path, error });
      });
    return () => controller.abort();
  }, [path, retryIndex]);
  return {
    data: state.path === path ? state.data : undefined,
    error: state.path === path ? state.error : undefined,
    retry: () => setRetry(value => value + 1),
  };
}
