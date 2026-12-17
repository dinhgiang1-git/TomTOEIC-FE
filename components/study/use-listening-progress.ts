'use client';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/vocabulary-api';
import {
  listeningRequest,
  type ListeningDetail,
  type ListeningMode,
  type ListeningProgress,
} from '../../lib/listening-api';
export type ListeningCheckpoint = {
  lessonId: string;
  title: string;
  contentVersion: string;
  segmentId: string;
  mode: ListeningMode;
  completed: boolean;
  updatedAt: string;
};
export const listeningLastKey = (owner: string) => `tomtoeic:listening:last:${owner}`;
export const listeningStorageKey = (owner: string, lesson: string) =>
  `tomtoeic:listening:${owner}:${lesson}`;
export function readListeningCheckpoint(key: string): ListeningCheckpoint | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return value &&
      typeof value.lessonId === 'string' &&
      typeof value.title === 'string' &&
      typeof value.contentVersion === 'string' &&
      typeof value.segmentId === 'string' &&
      ['listen', 'dictation', 'shadow'].includes(value.mode) &&
      typeof value.completed === 'boolean'
      ? value
      : null;
  } catch {
    return null;
  }
}
export function useListeningProgress(lesson: ListeningDetail, owner: string, account: boolean) {
  const initial: ListeningCheckpoint = {
    lessonId: lesson.id,
    title: lesson.title,
    contentVersion: lesson.contentVersion,
    segmentId: lesson.segments[0]?.id ?? '',
    mode: 'listen',
    completed: false,
    updatedAt: new Date().toISOString(),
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
  const pending = useRef<ListeningCheckpoint | null>(null);
  const busy = useRef(false);
  const alive = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const path = `/me/lessons/${encodeURIComponent(lesson.id)}/progress`;
  useEffect(() => {
    alive.current = true;
    const abort = new AbortController();
    controller.current = abort;
    revision.current = null;
    pending.current = null;
    setReady(false);
    const local = readListeningCheckpoint(listeningStorageKey(owner, lesson.id));
    const accept = (value: ListeningCheckpoint) => {
      current.current = value;
      setCheckpoint(value);
    };
    if (local) accept(local);
    if (!account) {
      setReady(true);
      setStatus('local');
    } else
      listeningRequest<ListeningProgress>(path, { private: true, signal: abort.signal })
        .then(value => {
          if (abort.signal.aborted) return;
          revision.current = value.revision;
          accept({
            ...initial,
            contentVersion: value.contentVersion,
            segmentId: value.segmentId,
            mode: value.mode,
            completed: value.completed,
            updatedAt: value.updatedAt ?? initial.updatedAt,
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
    return () => {
      alive.current = false;
      abort.abort();
    };
    // This hook is mounted with a key for lesson, version and account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadIndex]);
  async function flush() {
    if (busy.current || revision.current === null || !account) return;
    busy.current = true;
    try {
      while (pending.current && alive.current && revision.current !== null) {
        const value = pending.current;
        pending.current = null;
        setStatus('saving');
        const response: ListeningProgress = await listeningRequest<ListeningProgress>(path, {
          private: true,
          signal: controller.current?.signal,
          method: 'PUT',
          body: {
            contentVersion: value.contentVersion,
            expectedRevision: revision.current,
            requestId: crypto.randomUUID(),
            segmentId: value.segmentId,
            mode: value.mode,
            completed: value.completed,
          },
        });
        if (!alive.current) return;
        revision.current = response.revision;
        if (!pending.current) setStatus('synced');
      }
    } catch (error) {
      if (alive.current) {
        revision.current = null;
        pending.current = null;
        setStatus(error instanceof ApiError && error.status === 409 ? 'conflict' : 'error');
      }
    } finally {
      busy.current = false;
    }
  }
  function save(patch: Partial<Pick<ListeningCheckpoint, 'segmentId' | 'mode' | 'completed'>>) {
    const value = {
      ...current.current,
      ...patch,
      contentVersion: lesson.contentVersion,
      updatedAt: new Date().toISOString(),
    };
    current.current = value;
    setCheckpoint(value);
    try {
      localStorage.setItem(listeningStorageKey(owner, lesson.id), JSON.stringify(value));
      localStorage.setItem(listeningLastKey(owner), JSON.stringify(value));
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
    needsReset: checkpoint.contentVersion !== lesson.contentVersion,
    save,
    reload: () => setReload(value => value + 1),
    reset: () =>
      save({ segmentId: lesson.segments[0]?.id ?? '', mode: 'listen', completed: false }),
  };
}
