'use client';

import { useSyncExternalStore } from 'react';

export type PlaybackClock = {
  get(): number;
  set(ms: number): void;
  subscribe(listener: () => void): () => void;
};

export function createPlaybackClock(initial = 0): PlaybackClock {
  let current = initial;
  const listeners = new Set<() => void>();

  return {
    get() {
      return current;
    },
    set(ms: number) {
      if (ms === current) return;
      current = ms;
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const noopSubscribe = () => () => {};

export function usePlaybackTime(clock: PlaybackClock | undefined, fallback = 0): number {
  return useSyncExternalStore(
    clock ? clock.subscribe : noopSubscribe,
    () => (clock ? clock.get() : fallback),
    () => (clock ? clock.get() : fallback)
  );
}
