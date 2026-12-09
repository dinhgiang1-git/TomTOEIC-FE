'use client';
import { useEffect, useState } from 'react';
import { loadReviewQueue } from '../../lib/review-api';
import { reviewChangedEvent } from '../../lib/review-events';

export function useDueReviewCount(userId: string | undefined) {
  const [state, setState] = useState<{ userId: string; count?: number }>({ userId: '' });
  useEffect(() => {
    if (!userId) return;
    let active = true;
    let pending = false;
    let dirty = false;
    let delay: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    async function load() {
      if (!active || document.hidden) return;
      if (pending) { dirty = true; return; }
      pending = true;
      dirty = false;
      try {
        const queue = await loadReviewQueue(controller.signal, 1);
        if (active) setState({ userId: userId!, count: queue.dueCount });
      } catch { if (active) setState({ userId: userId! }); }
      finally {
        pending = false;
        if (active && dirty) schedule();
      }
    }
    function schedule() { clearTimeout(delay); delay = setTimeout(() => void load(), 200); }
    void load();
    const timer = window.setInterval(() => void load(), 60000);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('focus', schedule);
    window.addEventListener(reviewChangedEvent, schedule);
    return () => {
      active = false; controller.abort(); clearTimeout(delay); window.clearInterval(timer);
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('focus', schedule);
      window.removeEventListener(reviewChangedEvent, schedule);
    };
  }, [userId]);
  return state.userId === userId ? state.count : undefined;
}
