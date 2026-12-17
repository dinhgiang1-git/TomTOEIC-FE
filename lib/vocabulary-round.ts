import type { Word } from './content';

export type RoundAnswers = Record<string, boolean>;
export const roundWordKey = (word: Word) => word.id ?? word.term;
export function recordRoundAnswer(
  words: Word[],
  answers: RoundAnswers,
  word: Word,
  correct: boolean
): RoundAnswers {
  const key = roundWordKey(word);
  return words.some(item => roundWordKey(item) === key) ? { ...answers, [key]: correct } : answers;
}
export function summarizeVocabularyRound(words: Word[], answers: RoundAnswers) {
  const unique = [...new Map(words.map(word => [roundWordKey(word), word])).values()];
  const answered = unique.filter(word =>
    Object.prototype.hasOwnProperty.call(answers, roundWordKey(word))
  );
  const correct = answered.filter(word => answers[roundWordKey(word)]);
  const review = unique.filter(word => answers[roundWordKey(word)] !== true);
  return {
    total: unique.length,
    answered: answered.length,
    correct: correct.length,
    remaining: unique.length - answered.length,
    review,
    complete: unique.length > 0 && answered.length === unique.length,
  };
}
