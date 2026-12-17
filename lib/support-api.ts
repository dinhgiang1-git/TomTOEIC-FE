import { auth } from './auth';

export type SupportMessage = {
  id: string;
  sender: 'learner' | 'support';
  body: string;
  image?: string | null;
  createdAt: string;
};
export type SupportPage = { items: SupportMessage[]; hasMore: boolean; nextBefore?: string | null };
export type SupportDraft = { body: string; image: string | null; requestId: string };
export type SupportConversation = {
  userId: string;
  displayName: string;
  email: string;
  lastMessageId: string;
  preview: string;
  sender: string;
  updatedAt: string;
  unreadCount: number;
};
export type SupportInbox = { items: SupportConversation[]; page: number; hasMore: boolean };
export type SupportSummary = {
  unreadCount: number;
  conversations: number;
  emailConfigured: boolean;
  emailRecipient: string;
  pendingEmails: number;
};

export async function supportRequest<T>(
  path: string,
  signal: AbortSignal,
  body?: unknown
): Promise<T> {
  const response = await auth.fetch(path, {
    signal,
    ...(body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
  });
  if (!response.ok) throw new Error(`Support request failed (${response.status})`);
  return response.status === 204 ? (undefined as T) : (response.json() as Promise<T>);
}

export function loadSupportInbox(
  search: string,
  unread: boolean,
  page: number,
  signal: AbortSignal
) {
  return supportRequest<SupportInbox>(
    `/api/admin/support/conversations?${new URLSearchParams({ search, unread: String(unread), page: String(page) })}`,
    signal
  );
}
export function markSupportRead(throughId: string, signal: AbortSignal, userId?: string) {
  return supportRequest<void>(
    userId ? `/api/admin/support/read?${new URLSearchParams({ userId })}` : '/api/support/read',
    signal,
    { throughId }
  );
}

export function mergeSupportMessages(current: SupportMessage[], incoming: SupportMessage[]) {
  const messages = new Map(current.map(item => [item.id, item]));
  incoming.forEach(item => messages.set(item.id, item));
  return [...messages.values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
  );
}

export async function loadSupportMessages(
  signal: AbortSignal,
  before?: string
): Promise<SupportPage> {
  const query = new URLSearchParams({ limit: '30' });
  if (before) query.set('before', before);
  const response = await auth.fetch(`/api/support/messages?${query}`, { signal });
  if (!response.ok) throw new Error('Support messages unavailable');
  return response.json() as Promise<SupportPage>;
}

export async function sendSupportMessage(
  draft: SupportDraft,
  signal: AbortSignal
): Promise<SupportMessage> {
  const response = await auth.fetch('/api/support/messages', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: draft.body, image: draft.image, requestId: draft.requestId }),
  });
  if (!response.ok) throw new Error('Support message was not confirmed');
  return response.json() as Promise<SupportMessage>;
}
