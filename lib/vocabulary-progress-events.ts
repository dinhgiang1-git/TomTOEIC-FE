export const vocabularyProgressChangedEvent = 'tomtoeic:vocabulary-progress-changed';
export function notifyVocabularyProgressChanged() {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new Event(vocabularyProgressChangedEvent));
}
