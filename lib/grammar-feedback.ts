import type { GrammarMcq } from './grammar-mcq-api';
export type GrammarTrap = GrammarMcq['trap'];
export type GrammarLedger = {
  first: Record<string, boolean>;
  latest: Record<string, boolean>;
  missed: string[];
  redeemed: string[];
};
export const emptyGrammarLedger: GrammarLedger = {
  first: {},
  latest: {},
  missed: [],
  redeemed: [],
};
export function recordGrammarAttempt(
  ledger: GrammarLedger,
  id: string,
  correct: boolean,
  recovering: boolean
) {
  const redemption = recovering && correct && ledger.latest[id] === false;
  return {
    ledger: {
      first: id in ledger.first ? ledger.first : { ...ledger.first, [id]: correct },
      latest: { ...ledger.latest, [id]: correct },
      missed: !correct && !ledger.missed.includes(id) ? [...ledger.missed, id] : ledger.missed,
      redeemed:
        redemption && !ledger.redeemed.includes(id) ? [...ledger.redeemed, id] : ledger.redeemed,
    },
    redemption,
  };
}
export function grammarTrapSummary(
  questions: Pick<GrammarMcq, 'id' | 'trap'>[],
  answers: Record<string, boolean>
) {
  const groups = new Map<GrammarTrap, { trap: GrammarTrap; correct: number; wrong: number }>();
  for (const q of questions) {
    if (!(q.id in answers)) continue;
    const group = groups.get(q.trap) ?? { trap: q.trap, correct: 0, wrong: 0 };
    if (answers[q.id]) group.correct++;
    else group.wrong++;
    groups.set(q.trap, group);
  }
  const values = [...groups.values()];
  return {
    needsPractice: values
      .filter(g => g.wrong > 0)
      .sort((a, b) => b.wrong - a.wrong || a.trap.localeCompare(b.trap)),
    strongest: values
      .filter(g => g.correct > 0)
      .sort((a, b) => b.correct - a.correct || a.wrong - b.wrong || a.trap.localeCompare(b.trap)),
  };
}
export function grammarMasteryEligible(total: number, values: (boolean | null | undefined)[]) {
  return (
    total > 0 &&
    values.length === total &&
    values.every(value => typeof value === 'boolean') &&
    values.filter(Boolean).length / total >= 0.8
  );
}
export function translationFeedbackKind(
  verdict: string
): 'correct' | 'partial' | 'incorrect' | 'none' {
  return verdict === 'correct'
    ? 'correct'
    : verdict === 'partial'
      ? 'partial'
      : verdict === 'incorrect'
        ? 'incorrect'
        : 'none';
}
