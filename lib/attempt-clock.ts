// Foreground question time, not a claim of attention or total time on site.
export function createAttemptClock(now: () => number) {
  let elapsed = 0;
  let started: number | null = null;
  function pause() {
    if (started !== null) elapsed += Math.max(0, now() - started);
    started = null;
  }
  return {
    resume() {
      if (started === null) started = now();
    },
    pause,
    take() {
      pause();
      return Math.min(3600000, Math.max(0, Math.round(elapsed)));
    },
  };
}
