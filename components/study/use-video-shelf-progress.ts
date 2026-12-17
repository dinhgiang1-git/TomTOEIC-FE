'use client';
import { useEffect, useState } from 'react';
import { listeningRequest } from '../../lib/listening-api';
import { currentVideoResume, type StudioVideoResume } from '../../lib/listening-studio';
import type { ListeningVideo } from '../../lib/listening-video-api';
export function useVideoShelfProgress(
  videos: ListeningVideo[] | undefined,
  owner: string,
  account: boolean,
  ready: boolean
) {
  const [state, setState] = useState<{
      key: string;
      values: Record<string, StudioVideoResume>;
      error: boolean;
    }>({ key: '', values: {}, error: false }),
    [retry, setRetry] = useState(0);
  const key = owner + ':' + (videos ?? []).map(v => v.id + ':' + v.contentVersion).join(',');
  useEffect(() => {
    const c = new AbortController();
    setState({ key, values: {}, error: false });
    if (!ready || !videos?.length) return () => c.abort();
    const accept = (rows: unknown[]) => {
      const values: Record<string, StudioVideoResume> = {};
      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const id = (raw as StudioVideoResume).videoId;
        const video = videos.find(v => v.id === id);
        if (!video) continue;
        const safe = currentVideoResume(raw, id, video.contentVersion);
        if (safe) values[id] = safe;
      }
      if (!c.signal.aborted) setState({ key, values, error: false });
    };
    if (account)
      listeningRequest<{ items: StudioVideoResume[] }>(
        '/me/videos/progress?' + new URLSearchParams({ ids: videos.map(v => v.id).join(',') }),
        { private: true, signal: c.signal }
      )
        .then(v => {
          if (!Array.isArray(v.items)) throw Error('Invalid progress response');
          accept(v.items);
        })
        .catch(() => {
          if (!c.signal.aborted) setState({ key, values: {}, error: true });
        });
    else
      try {
        accept(
          videos.map(v => {
            const raw = JSON.parse(localStorage.getItem('tomtoeic:video:guest:' + v.id) || 'null');
            return raw ? { ...raw, videoId: v.id } : null;
          })
        );
      } catch {
        setState({ key, values: {}, error: true });
      }
    return () => c.abort();
  }, [key, ready, account, retry]);
  return {
    values: state.key === key ? state.values : {},
    error: state.key === key && state.error,
    retry: () => setRetry(v => v + 1),
  };
}
