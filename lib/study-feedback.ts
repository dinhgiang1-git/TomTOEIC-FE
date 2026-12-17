export type CelebrationTier = 'encourage' | 'great' | 'perfect';
export type ComboState = {
  streak: number;
  bestStreak: number;
  brokenStreak: number;
  milestone: 0 | 3 | 5 | 10;
};
export const emptyCombo: ComboState = { streak: 0, bestStreak: 0, brokenStreak: 0, milestone: 0 };
export function advanceCombo(state: ComboState, correct: boolean): ComboState {
  const streak = correct ? state.streak + 1 : 0;
  return {
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    brokenStreak: !correct && state.streak >= 3 ? state.streak : 0,
    milestone: streak === 3 || streak === 5 || streak === 10 ? streak : 0,
  };
}
export function celebrationTier(
  total: number,
  correct: number | undefined,
  completed: boolean
): CelebrationTier {
  if (!completed || total < 1 || correct === undefined) return 'encourage';
  if (correct >= total && total >= 3) return 'perfect';
  return correct / total >= 0.7 ? 'great' : 'encourage';
}
export function feedbackRate(combo: number) {
  return combo <= 2 ? 1 : Math.min(1.24, 1 + (Math.max(1, combo) - 1) * 0.045);
}
export function burstTier(streak: number) {
  return streak >= 10 ? 3 : streak >= 5 ? 2 : streak >= 3 ? 1 : 0;
}
export const hapticPatterns = {
  correct: [10],
  comboMilestone: [14, 28, 18],
  incorrect: [18, 36, 18],
  complete: [16, 32, 24, 32, 42],
};
export function triggerHaptic(kind: keyof typeof hapticPatterns) {
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      navigator.vibrate(hapticPatterns[kind]);
  } catch {
    /* Optional device capability. */
  }
}

/** Claim a server receipt once per user/session before any counters or rewards change. */
export function claimStudyReceipt(seen: Set<string>, userId: string, requestId: string) {
  const key = `${userId}:${requestId}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
}
