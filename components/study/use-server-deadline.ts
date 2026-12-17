'use client';
import { useEffect, useState } from 'react';
export function remainingServerSeconds(expiresAt: string, serverNow: string, elapsedMs = 0) {
  const value = Date.parse(expiresAt) - Date.parse(serverNow) - Math.max(0, elapsedMs);
  return Number.isFinite(value) ? Math.max(0, Math.ceil(value / 1000)) : 0;
}
export function reconciledElapsedMs(perfElapsedMs: number, wallElapsedMs: number) {
  return Math.max(
    0,
    Number.isFinite(perfElapsedMs) ? perfElapsedMs : 0,
    Number.isFinite(wallElapsedMs) ? wallElapsedMs : 0
  );
}
export function useServerDeadline(expiresAt: string, serverNow: string) {
  const [remaining, setRemaining] = useState(() => remainingServerSeconds(expiresAt, serverNow));
  useEffect(() => {
    const perfAnchor = performance.now();
    const wallAnchor = Date.now();
    const update = () => {
      const elapsed = reconciledElapsedMs(performance.now() - perfAnchor, Date.now() - wallAnchor);
      setRemaining(remainingServerSeconds(expiresAt, serverNow, elapsed));
    };
    update();
    const timer = window.setInterval(update, 500);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [expiresAt, serverNow]);
  return remaining;
}
