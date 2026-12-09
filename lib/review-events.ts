export const reviewChangedEvent = 'tomtoeic:reviews-changed';
export function notifyReviewsChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(reviewChangedEvent));
}
