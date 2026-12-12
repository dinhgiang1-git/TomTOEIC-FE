function lastTopicStorageKey(bookHref: string) {
  const normalized = bookHref.endsWith('/') ? bookHref : `${bookHref}/`;
  return `tomtoeic:last-topic:${normalized}`;
}

export function rememberLastTopic(bookHref: string, topicRoute: string) {
  if (typeof window === 'undefined' || !topicRoute) return;
  try {
    window.sessionStorage.setItem(lastTopicStorageKey(bookHref), topicRoute);
  } catch {
    // Ignore storage failures in private browsing or restricted contexts.
  }
}

export function readLastTopic(bookHref: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(lastTopicStorageKey(bookHref));
  } catch {
    return null;
  }
}
