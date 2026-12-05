import data from '../content/topics.json';

import type { Language } from './preferences';

export const topics = data;
export type Topic = (typeof topics)[number];
export type Word = Topic['words'][number];
export function topicCopy(topic: Topic, language: Language) {
  return language === 'en' ? topic.en ?? topic : topic;
}

export type Answers = Record<string, number>;

const fillPrompts: Partial<Record<string, string>> = {
  colleague: 'Lan and I work together. She is my ______.',
  printer: 'Use the ______ to make a paper copy of your report.',
};

export function wordKey(topic: Topic, word: Word) {
  return `${topic.slug}/${word.term}`;
}

export function getQuestions(topic: Topic) {
  return topic.words.map((word, index) => {
    const fillPrompt = fillPrompts[word.term];
    const fill = Boolean(fillPrompt);
    const optionValues = topic.words.filter((_, other) => other !== index);
    const alternatives = [...optionValues.filter(item => item.part === word.part), ...optionValues.filter(item => item.part !== word.part)];
    const options = alternatives.slice(0, 3).map(item => fill ? item.term : item.meaning);
    const correctIndex = (index + 1) % (options.length + 1);
    options.splice(correctIndex, 0, fill ? word.term : word.meaning);
    return {
      word,
      id: word.term,
      prompt: fillPrompt ?? `“${word.term}” có nghĩa là gì?`,
      options,
      correctIndex,
      fill,
    };
  });
}

export function getScore(topic: Topic, answers: Answers) {
  return getQuestions(topic).filter(question => answers[question.id] === question.correctIndex).length;
}
