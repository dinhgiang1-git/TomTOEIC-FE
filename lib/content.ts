import { buildDistractorRound } from './distractor-engine';
import data from '../content/topics.json';

import type { Language } from './preferences';

export const topics = data;
export type WordAudio = { id: string; kind: string; locale: string; gender: string; url: string };
export type Word = (typeof topics)[number]['words'][number] & {
  id?: string;
  imageUrl?: string;
  additionalMeanings?: { id: string; part?: string; meaning: string }[];
  audio?: WordAudio[];
};
export type Topic = Omit<(typeof topics)[number], 'words'> & { words: Word[]; unitId?: string };
export function topicCopy(topic: Topic, language: Language) {
  return language === 'en' ? (topic.en ?? topic) : topic;
}

export type Answers = Record<string, number>;

export function wordKey(topic: Topic, word: Word) {
  return `${topic.unitId ?? topic.slug}/${word.id ?? word.term}`;
}

export function getQuestions(topic: Topic, seed = topic.slug) {
  const choices = buildDistractorRound(topic.words, { seed }, 'choice');
  return topic.words.map((word, index) => {
    const question = choices[index];
    return {
      word,
      id: word.term,
      prompt: `“${word.term}” có nghĩa là gì?`,
      options: question.options.map(option => option.text),
      correctIndex: question.correctIndex,
      fill: false,
      fallback: question.fallback,
    };
  });
}

export function getScore(topic: Topic, answers: Answers, seed = topic.slug) {
  return getQuestions(topic, seed).filter(
    question => !question.fallback && answers[question.id] === question.correctIndex
  ).length;
}

/** Preserve historical correctness when replacing the old predictable option order. */
export function migrateLegacyAnswers(
  topic: Topic,
  answers: Answers,
  questions = getQuestions(topic)
): Answers {
  const oldCount = Math.min(4, topic.words.length);
  return Object.fromEntries(
    questions
      .filter(q => !q.fallback && answers[q.id] !== undefined)
      .map(q => {
        const originalIndex = topic.words.findIndex(w => w.term === q.id);
        return [q.id, answers[q.id] === (originalIndex + 1) % oldCount ? q.correctIndex : -1];
      })
  );
}
