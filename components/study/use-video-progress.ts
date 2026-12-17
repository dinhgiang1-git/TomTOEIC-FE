'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/vocabulary-api';
import { listeningRequest } from '../../lib/listening-api';
import type { ListeningVideoDetail, VideoProgress } from '../../lib/listening-video-api';

type Checkpoint = Pick<
  VideoProgress,
  'contentVersion' | 'positionMs' | 'cueId' | 'mode' | 'completed'
>;
export function useVideoProgress(video: ListeningVideoDetail, owner: string, account: boolean) {
  const initial: Checkpoint = {
    contentVersion: video.contentVersion,
    positionMs: 0,
    mode: 'listen',
    completed: false,
  };
  const [checkpoint, setCheckpoint] = useState(initial);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<'local' | 'saving' | 'synced' | 'error' | 'conflict'>(
    'local'
  );
  const [storageError, setStorageError] = useState(false);
  const [reloadIndex, setReload] = useState(0);
  const current = useRef(initial);
  const revision = useRef<number | null>(null);
  const pending = useRef<Checkpoint | null>(null);
  const busy = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const path = '/me/videos/' + encodeURIComponent(video.id) + '/progress';
  const key = 'tomtoeic:video:' + owner + ':' + video.id;
  useEffect(() => {
    const abort = new AbortController();
    controller.current = abort;
    revision.current = null;
    pending.current = null;
    busy.current = false;
    setReady(false);
    function accept(value: Checkpoint) {
      current.current = value;
      setCheckpoint(value);
    }
    if (!account) {
      try {
        const local = JSON.parse(localStorage.getItem(key) || 'null');
        if (
          local &&
          typeof local.contentVersion === 'string' &&
          Number.isInteger(local.positionMs) &&
          local.positionMs >= 0 &&
          local.positionMs <= 86400000 &&
          ['listen', 'shadow', 'dictation'].includes(local.mode) &&
          typeof local.completed === 'boolean'
        )
          accept(local);
      } catch {
        setStorageError(true);
      }
      setReady(true);
      setStatus('local');
    } else
      listeningRequest<VideoProgress>(path, { private: true, signal: abort.signal })
        .then(value => {
          if (abort.signal.aborted) return;
          revision.current = value.revision;
          accept({
            contentVersion: value.contentVersion,
            positionMs: value.positionMs,
            cueId: value.cueId,
            mode: value.mode,
            completed: value.completed,
          });
          setReady(true);
          setStatus('synced');
        })
        .catch(() => {
          if (!abort.signal.aborted) {
            setReady(true);
            setStatus('error');
          }
        });
    return () => abort.abort();
    // The workspace is keyed by video version and account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadIndex]);
  async function flush() {
    if (busy.current || revision.current === null || !account) return;
    const abort = controller.current;
    busy.current = true;
    try {
      while (pending.current && abort && !abort.signal.aborted && revision.current !== null) {
        const value = pending.current;
        pending.current = null;
        setStatus('saving');
        const response: VideoProgress = await listeningRequest<VideoProgress>(path, {
          private: true,
          signal: abort.signal,
          method: 'PUT',
          body: { ...value, expectedRevision: revision.current, requestId: crypto.randomUUID() },
        });
        if (abort.signal.aborted) return;
        revision.current = response.revision;
        if (!pending.current) setStatus('synced');
      }
    } catch (error) {
      if (abort && !abort.signal.aborted) {
        revision.current = null;
        pending.current = null;
        setStatus(error instanceof ApiError && error.status === 409 ? 'conflict' : 'error');
      }
    } finally {
      if (controller.current === abort) busy.current = false;
    }
  }
  function save(patch: Partial<Checkpoint>) {
    if (!ready) return;
    const value = {
      ...current.current,
      ...patch,
      positionMs: Math.max(
        0,
        Math.min(86400000, Math.round(patch.positionMs ?? current.current.positionMs))
      ),
    };
    current.current = value;
    setCheckpoint(value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
    pending.current = value;
    if (account && revision.current !== null) void flush();
  }
  return {
    checkpoint,
    ready,
    status,
    storageError,
    needsReset: checkpoint.contentVersion !== video.contentVersion,
    save,
    reload: () => setReload(value => value + 1),
    reset: () => save({ ...initial, cueId: undefined }),
  };
}
