import { topics } from './content';
import { learningLevels } from './learning-levels';

export const vocabularyCollections = (['TOEIC', 'IELTS'] as const).map(name => ({
  name,
  id: `bo-${name.toLowerCase()}`,
  books: learningLevels.map(level => ({
    name,
    level,
    slug: name === 'TOEIC' ? level.slug : `ielts-${level.slug}`,
  })),
}));

export const vocabularyBooks = vocabularyCollections.flatMap(collection => collection.books);

export function topicsForBook(slug: string) {
  return topics.filter(topic => topic.level === slug);
}
