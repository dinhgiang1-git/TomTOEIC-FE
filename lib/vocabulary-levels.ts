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
