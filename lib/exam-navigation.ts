import type { ExamGroup, ExamSummary, FlatExamAttempt } from './exam-api';
import type { SessionAnswer } from './answer-session';

export function examPartProgress(
  questions: FlatExamAttempt['questions'],
  answers: SessionAnswer[]
) {
  const saved = new Map(answers.map(answer => [answer.questionId, answer]));
  return [...new Set(questions.map(question => question.part))]
    .sort((a, b) => a - b)
    .map(part => {
      const rows = questions.filter(question => question.part === part);
      return {
        part,
        total: rows.length,
        answered: rows.filter(question => saved.get(question.id)?.selectedKey != null).length,
        flagged: rows.filter(question => saved.get(question.id)?.flagged).length,
      };
    });
}
export function adjacentExamGroup(
  questions: FlatExamAttempt['questions'],
  index: number,
  direction: -1 | 1
) {
  const current = questions[index];
  if (!current) return 0;
  if (direction === -1) {
    const previous = questions
      .slice(0, index)
      .findLast(question => question.groupId !== current.groupId);
    return previous
      ? questions.findIndex(question => question.groupId === previous.groupId)
      : index;
  }
  const next = questions.findIndex(
    (question, position) => position > index && question.groupId !== current.groupId
  );
  return next < 0 ? index : next;
}
export function orderedGroupQuestions(group: ExamGroup) {
  return [...group.questions].sort((a, b) => a.questionNumber - b.questionNumber);
}
export function examCatalogState(exam: ExamSummary) {
  if (exam.latestAttempt?.status === 'IN_PROGRESS') return 'in-progress';
  if (exam.latestAttempt?.status === 'EXPIRED') return 'expired';
  if (exam.bestEstimatedTotal != null || (exam.attemptCount ?? 0) > 0) return 'attempted';
  return exam.attemptCount === 0 ? 'not-started' : 'unknown';
}
export type PassageHighlight = { start: number; end: number };
export function mergePassageHighlight(
  text: string,
  existing: PassageHighlight[],
  next: PassageHighlight
) {
  if (
    !Number.isInteger(next.start) ||
    !Number.isInteger(next.end) ||
    next.start < 0 ||
    next.end > text.length ||
    next.start >= next.end
  )
    return existing;
  const sorted = [...existing, next].sort((a, b) => a.start - b.start);
  return sorted.reduce<PassageHighlight[]>((result, range) => {
    const last = result.at(-1);
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else result.push({ ...range });
    return result;
  }, []);
}

// Repeated audio URLs represent one continuous Listening track, not group clips.
export function sharedListeningAudio(groups: ExamGroup[]): string | null {
  const listening = groups.filter(group => group.part <= 4);
  const url = listening[0]?.audioUrl;
  return listening.length > 1 && url && listening.every(group => group.audioUrl === url)
    ? url
    : null;
}
