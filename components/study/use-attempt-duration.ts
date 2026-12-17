'use client';

import { useEffect, useRef } from 'react';
import { createAttemptClock } from '../../lib/attempt-clock';

export function useAttemptDuration(key: string, enabled: boolean) {
  const current = useRef<ReturnType<typeof createAttemptClock> | null>(null);
  useEffect(() => {
    const clock = createAttemptClock(() => performance.now());
    current.current = clock;
    const update = () => {
      if (enabled && !document.hidden) clock.resume();
      else clock.pause();
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      clock.pause();
      document.removeEventListener('visibilitychange', update);
      if (current.current === clock) current.current = null;
    };
  }, [key, enabled]);
  return () => current.current?.take();
}
