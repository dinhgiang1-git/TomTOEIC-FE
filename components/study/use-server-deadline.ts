'use client';
import { useEffect, useState } from 'react';
export function remainingServerSeconds(expiresAt: string, serverNow: string, elapsedMs = 0) {
  const value = Date.parse(expiresAt) - Date.parse(serverNow) - Math.max(0, elapsedMs);
  return Number.isFinite(value) ? Math.max(0, Math.ceil(value / 1000)) : 0;
}
export function useServerDeadline(expiresAt: string, serverNow: string) {
  const [remaining, setRemaining] = useState(() => remainingServerSeconds(expiresAt, serverNow));
  useEffect(() => {
    const anchor = performance.now();
    const update = () => setRemaining(remainingServerSeconds(expiresAt, serverNow, performance.now() - anchor));
    update(); const timer = window.setInterval(update, 500);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [expiresAt, serverNow]);
  return remaining;
}
