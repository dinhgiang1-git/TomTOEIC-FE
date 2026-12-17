'use client';
import { useEffect, useState } from 'react';
export function useCountUp(value: number) {
  const target = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const [current, setCurrent] = useState(target);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCurrent(target);
      return;
    }
    let frame = 0,
      start: number | undefined;
    setCurrent(0);
    const tick = (time: number) => {
      start ??= time;
      const progress = Math.min(1, (time - start) / 550);
      setCurrent(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return current;
}
