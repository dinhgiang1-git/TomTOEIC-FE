'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { auth, type AuthUser as User } from '../lib/auth';
import {
  emptyProgress,
  mergeProgress,
  progressKey,
  readProgress,
  type Lesson,
  type Progress,
} from '../lib/progress';

type ProgressContext = {
  progress: Progress;
  ready: boolean;
  user: User | null;
  storageError: boolean;
  saveLesson: (slug: string, lesson: Lesson) => boolean;
};

const Context = createContext<ProgressContext | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState(emptyProgress);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const current = useRef({ key: progressKey, data: emptyProgress });
  const loadedOwner = useRef<string | null | undefined>(undefined);

  const persist = useCallback((key: string, data: Progress) => {
    current.current = { key, data };
    setProgress(data);
    try {
      localStorage.setItem(key, JSON.stringify(data));
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }, []);

  useEffect(() => {
    const load = (nextUser: User | null) => {
      const nextOwner = nextUser?.id ?? null;
      if (loadedOwner.current !== nextOwner) {
        loadedOwner.current = nextOwner;
        const key = nextUser ? `${progressKey}/${nextUser.id}` : progressKey;
        const guest = readProgress(progressKey);
        const account =
          current.current.key === key &&
          (Object.keys(current.current.data.lessons).length ||
            Object.keys(current.current.data.flags).length)
            ? current.current.data
            : readProgress(key);
        persist(key, nextUser ? mergeProgress(account, guest) : account);
      }
      setUser(nextUser);
      setReady(true);
    };
    let active = true;
    const unsubscribe = auth.subscribe(next => {
      if (active) load(next);
    });
    void auth.refresh().finally(() => {
      if (!active) return;
      if (loadedOwner.current === undefined) load(null);
      else setReady(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [persist]);

  useEffect(() => {
    function refresh() {
      if (document.visibilityState === 'visible') void auth.me().catch(() => {});
    }
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  // Guest/legacy lessons stay local. Account vocabulary states use useUnitLearning and the API.

  const saveLesson = useCallback(
    (slug: string, lesson: Lesson) => {
      const { key, data } = current.current;
      const updatedAt = Math.max(Date.now(), (data.lessons[slug]?.updatedAt ?? 0) + 1);
      return persist(key, {
        ...data,
        lessons: { ...data.lessons, [slug]: { updatedAt, value: lesson } },
      });
    },
    [persist]
  );

  const value = useMemo(
    () => ({ progress, ready, user, storageError, saveLesson }),
    [progress, ready, user, storageError, saveLesson]
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useProgress() {
  const context = useContext(Context);
  if (!context) throw new Error('ProgressProvider is missing');
  return context;
}
