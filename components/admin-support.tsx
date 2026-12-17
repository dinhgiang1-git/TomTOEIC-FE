'use client';

import { SupportIcon } from './ui/page-icons';
import {
  ArrowLeft,
  Bell,
  Inbox,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  loadSupportInbox,
  markSupportRead,
  mergeSupportMessages,
  supportRequest,
  type SupportConversation,
  type SupportDraft,
  type SupportInbox,
  type SupportMessage,
  type SupportPage,
  type SupportSummary,
} from '../lib/support-api';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';

export function useSupportSummary(enabled = true) {
  const [summary, setSummary] = useState<SupportSummary | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let pending = false;
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const result = await supportRequest<SupportSummary>(
          '/api/admin/support/summary',
          AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
        );
        if (!controller.signal.aborted) {
          setSummary(result);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        pending = false;
      }
    }
    void load();
    const timer = window.setInterval(load, 10000);
    document.addEventListener('visibilitychange', load);
    window.addEventListener('support-updated', load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
      window.removeEventListener('support-updated', load);
    };
  }, [enabled]);
  return { summary, failed };
}

export function AdminSupport({ summary }: { summary: SupportSummary | null }) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const copy = (vi: string, english: string) => (en ? english : vi);
  const [search, setSearch] = useState('');
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<SupportInbox | null>(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<SupportConversation | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    setError(false);
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const data = await loadSupportInbox(
          search,
          unread,
          page,
          AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
        );
        if (!controller.signal.aborted) {
          setResult(data);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        pending = false;
      }
    }
    const delay = setTimeout(load, 250);
    const timer = setInterval(load, 10000);
    document.addEventListener('visibilitychange', load);
    return () => {
      controller.abort();
      clearTimeout(delay);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [search, unread, page, revision]);
  function updated() {
    setRevision(n => n + 1);
    window.dispatchEvent(new Event('support-updated'));
  }
  return (
    <section className="grid min-w-0 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="m-0 flex items-center gap-2 text-ui font-semibold text-link">
            <MessageCircle size={17} />
            TOMTOEIC SUPPORT
          </p>
          <h1 className="flex items-center gap-2.5 my-1 text-3xl font-bold">
            <SupportIcon />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {copy('Hộp thư hỗ trợ', 'Support inbox')}
            </span>
          </h1>
          <p className="m-0 text-ink-muted">
            {copy(
              'Lắng nghe học viên. Trả lời ngay tại đây.',
              'Listen to learners. Reply right here.'
            )}
          </p>
        </div>
        <Button variant="secondary" onClick={updated}>
          <RefreshCw size={16} />
          {copy('Làm mới', 'Refresh')}
        </Button>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <Bell size={19} className="text-link" />
          <strong className="mt-2 block text-2xl">{summary?.unreadCount ?? '—'}</strong>
          <span className="text-ui text-ink-muted">
            {copy('Tin nhắn chưa đọc', 'Unread messages')}
          </span>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <Inbox size={19} className="text-link" />
          <strong className="mt-2 block text-2xl">{summary?.conversations ?? '—'}</strong>
          <span className="text-ui text-ink-muted">{copy('Cuộc trò chuyện', 'Conversations')}</span>
        </div>
        <div className="col-span-2 rounded-xl border border-line bg-surface p-4 sm:col-span-1">
          <Mail size={19} className="text-link" />
          <strong className="mt-2 block text-ui">
            {summary?.emailRecipient ?? 'tomtoeic.work@gmail.com'}
          </strong>
          <span className="text-ui text-ink-muted">
            {summary
              ? summary.emailConfigured
                ? copy(
                    `Đã cấu hình gửi mail · ${summary.pendingEmails} thư đang chờ`,
                    `Email configured · ${summary.pendingEmails} queued`
                  )
                : copy('Cần cấu hình SMTP để nhận email', 'Configure SMTP to receive email')
              : copy('Đang kiểm tra cấu hình email…', 'Checking email configuration…')}
          </span>
        </div>
      </div>
      <div className="grid min-h-[35rem] min-w-0 overflow-hidden rounded-2xl border border-edge bg-surface md:h-[min(45rem,75dvh)] md:grid-cols-[minmax(16rem,0.85fr)_minmax(0,2fr)]">
        <aside
          className={cx(
            'min-h-0 min-w-0 flex-col border-line md:flex md:border-r',
            selected ? 'hidden' : 'flex'
          )}
        >
          <div className="grid gap-3 border-b border-line p-4">
            <label className="flex items-center gap-2 rounded-lg border border-line bg-paper px-3">
              <Search size={16} className="shrink-0 text-ink-muted" />
              <input
                aria-label={copy('Tìm học viên', 'Find a learner')}
                placeholder={copy('Tìm tên hoặc email…', 'Search name or email…')}
                value={search}
                onChange={e => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                className="min-w-0 w-full border-0 bg-transparent py-2 outline-none"
                maxLength={120}
              />
            </label>
            <label className="flex items-center gap-2 text-ui">
              <input
                type="checkbox"
                checked={unread}
                onChange={e => {
                  setUnread(e.target.checked);
                  setPage(0);
                }}
              />
              {copy('Chỉ hiện chưa đọc', 'Unread only')}
            </label>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto"
            aria-label={copy('Danh sách hội thoại', 'Conversations')}
          >
            {error && (
              <p role="alert" className="p-4 text-ui">
                {copy(
                  'Không tải được hộp thư. Hãy thử làm mới.',
                  'Could not load inbox. Please refresh.'
                )}
              </p>
            )}
            {!result && !error && (
              <p role="status" className="flex items-center gap-2 p-4 text-ink-muted">
                <Loader2 className="animate-spin" size={16} />
                {copy('Đang tải hộp thư…', 'Loading inbox…')}
              </p>
            )}
            {result?.items.length === 0 && (
              <div className="p-8 text-center text-ink-muted">
                <Inbox className="mx-auto mb-3" />
                <p>{copy('Chưa có hội thoại phù hợp.', 'No matching conversations.')}</p>
              </div>
            )}
            {result?.items.map(item => (
              <button
                type="button"
                key={item.userId}
                onClick={() => setSelected(item)}
                aria-pressed={selected?.userId === item.userId}
                className={cx(
                  'flex w-full gap-3 border-0 border-b border-line p-4 text-left hover:bg-surface-muted',
                  selected?.userId === item.userId ? 'bg-accent/35' : 'bg-transparent'
                )}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent font-bold text-accent-ink">
                  {item.displayName.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex justify-between gap-2">
                    <strong className="truncate">{item.displayName}</strong>
                    {item.unreadCount > 0 && (
                      <span className="rounded-full bg-action px-2 text-xs text-action-ink">
                        {item.unreadCount}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">{item.email}</span>
                  <span className="mt-1 block truncate text-ui">
                    {item.sender === 'support' ? copy('Bạn: ', 'You: ') : ''}
                    {item.preview}
                  </span>
                  <time dateTime={item.updatedAt} className="mt-1 block text-xs text-ink-muted">
                    {new Date(item.updatedAt).toLocaleString(en ? 'en' : 'vi-VN')}
                  </time>
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line p-3">
            <Button
              size="sm"
              variant="ghost"
              disabled={page === 0}
              onClick={() => setPage(p => p - 1)}
            >
              {copy('Trước', 'Previous')}
            </Button>
            <span className="text-ui">{page + 1}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!result?.hasMore}
              onClick={() => setPage(p => p + 1)}
            >
              {copy('Sau', 'Next')}
            </Button>
          </div>
        </aside>
        {selected ? (
          <SupportThread
            key={selected.userId}
            conversation={selected}
            onBack={() => setSelected(null)}
            onUpdate={updated}
          />
        ) : (
          <div className="hidden flex-col items-center justify-center gap-3 p-8 text-center md:flex">
            <span className="rounded-2xl bg-accent/40 p-5">
              <MessageCircle size={36} className="text-link" />
            </span>
            <h2 className="mb-0 text-xl font-bold">
              {copy('Mỗi tin nhắn đều quan trọng', 'Every message matters')}
            </h2>
            <p className="max-w-sm text-ink-muted">
              {copy(
                'Chọn một cuộc trò chuyện để xem câu hỏi và hỗ trợ học viên.',
                'Choose a conversation to help a learner.'
              )}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function SupportThread({
  conversation,
  onBack,
  onUpdate,
}: {
  conversation: SupportConversation;
  onBack: () => void;
  onUpdate: () => void;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const copy = (vi: string, english: string) => (en ? english : vi);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [before, setBefore] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [older, setOlder] = useState(false);
  const retry = useRef<SupportDraft | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const life = useRef<AbortController | null>(null);
  const first = useRef(true);
  const readThrough = useRef('');
  const userQuery = new URLSearchParams({ userId: conversation.userId });
  const path = `/api/admin/support/messages?${userQuery}`;
  useEffect(() => {
    const controller = new AbortController();
    life.current = controller;
    let pending = false;
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const data = await supportRequest<SupportPage>(
          path,
          AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
        );
        if (controller.signal.aborted) return;
        setMessages(current => mergeSupportMessages(current, data.items));
        setError('');
        if (first.current) {
          setBefore(data.hasMore ? (data.nextBefore ?? undefined) : undefined);
          first.current = false;
        }
        const latest = data.items.at(-1)?.id;
        if (latest && latest !== readThrough.current) {
          await markSupportRead(latest, controller.signal, conversation.userId);
          readThrough.current = latest;
          onUpdate();
        }
      } catch {
        if (!controller.signal.aborted)
          setError(
            copy(
              'Không tải hoặc cập nhật được hội thoại. Đang thử lại…',
              'Could not update conversation. Retrying…'
            )
          );
      } finally {
        pending = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    const timer = setInterval(load, 5000);
    document.addEventListener('visibilitychange', load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
    // The thread remounts when the selected user changes. Keep polling independent of parent refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.userId]);
  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);
  async function loadOlder() {
    if (!before || older) return;
    setOlder(true);
    try {
      const data = await supportRequest<SupportPage>(
        `${path}&before=${before}`,
        AbortSignal.any([life.current!.signal, AbortSignal.timeout(15000)])
      );
      if (life.current!.signal.aborted) return;
      const element = log.current,
        height = element?.scrollHeight ?? 0,
        top = element?.scrollTop ?? 0;
      follow.current = false;
      setMessages(current => mergeSupportMessages(current, data.items));
      setBefore(data.hasMore ? (data.nextBefore ?? undefined) : undefined);
      requestAnimationFrame(() => {
        if (element) element.scrollTop = top + element.scrollHeight - height;
      });
    } catch {
      if (!life.current?.signal.aborted)
        setError(copy('Không tải được tin nhắn cũ.', 'Could not load older messages.'));
    } finally {
      if (!life.current?.signal.aborted) setOlder(false);
    }
  }
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError('');
    if (!retry.current || retry.current.body !== draft.trim())
      retry.current = { body: draft.trim(), image: null, requestId: crypto.randomUUID() };
    try {
      const saved = await supportRequest<SupportMessage>(
        path,
        AbortSignal.any([life.current!.signal, AbortSignal.timeout(20000)]),
        retry.current
      );
      if (life.current!.signal.aborted) return;
      follow.current = true;
      setMessages(current => mergeSupportMessages(current, [saved]));
      setDraft('');
      retry.current = null;
      onUpdate();
    } catch {
      if (!life.current?.signal.aborted)
        setError(
          copy(
            'Chưa xác nhận gửi thành công. Bấm gửi lại để thử lại.',
            'Delivery unconfirmed. Send again to retry.'
          )
        );
    } finally {
      if (!life.current?.signal.aborted) setSending(false);
    }
  }
  return (
    <div className="flex min-h-[35rem] min-w-0 flex-col overflow-hidden md:min-h-0">
      <header className="flex items-center gap-3 border-b border-line p-4">
        <Button
          size="sm"
          variant="ghost"
          className="md:hidden"
          aria-label={copy('Quay lại hộp thư', 'Back to inbox')}
          onClick={onBack}
        >
          <ArrowLeft size={18} />
        </Button>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent font-bold text-accent-ink">
          {conversation.displayName.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h2 className="m-0 truncate text-lg font-bold">{conversation.displayName}</h2>
          <p className="m-0 truncate text-ui text-ink-muted">{conversation.email}</p>
        </div>
      </header>
      <div
        ref={log}
        onScroll={e => {
          follow.current =
            e.currentTarget.scrollHeight -
              e.currentTarget.scrollTop -
              e.currentTarget.clientHeight <
            64;
        }}
        role="log"
        aria-label={copy('Tin nhắn hỗ trợ', 'Support messages')}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-paper p-4 sm:p-6"
      >
        {loading && (
          <p role="status" className="text-center text-ink-muted">
            {copy('Đang tải hội thoại…', 'Loading conversation…')}
          </p>
        )}
        {before && (
          <Button size="sm" variant="ghost" disabled={older} onClick={loadOlder}>
            {copy('Xem tin nhắn cũ', 'Older messages')}
          </Button>
        )}
        {messages.map(message => (
          <article
            key={message.id}
            className={cx(
              'max-w-[88%] rounded-2xl px-4 py-3 [overflow-wrap:anywhere]',
              message.sender === 'support'
                ? 'self-end rounded-br-sm bg-accent text-accent-ink'
                : 'self-start rounded-bl-sm border border-line bg-surface'
            )}
          >
            <p className="mb-1 mt-0 text-xs font-semibold opacity-70">
              {message.sender === 'support'
                ? copy('Bạn · Hỗ trợ TomTOEIC', 'You · TomTOEIC support')
                : conversation.displayName}
            </p>
            {message.body && <p className="m-0 whitespace-pre-wrap">{message.body}</p>}
            {message.image && (
              <a href={message.image} target="_blank" rel="noreferrer">
                <img
                  src={message.image}
                  alt={copy('Ảnh đính kèm của học viên', 'Learner attachment')}
                  className="mt-2 max-h-64 max-w-full rounded-lg"
                />
              </a>
            )}
            <time className="mt-2 block text-xs opacity-65" dateTime={message.createdAt}>
              {new Date(message.createdAt).toLocaleString(en ? 'en' : 'vi-VN')}
            </time>
          </article>
        ))}
      </div>
      <form onSubmit={send} className="border-t border-line bg-surface p-4">
        {error && (
          <p role="alert" className="mt-0 text-ui text-ink-muted">
            {error}
          </p>
        )}
        <label className="mb-2 block text-ui font-semibold" htmlFor="support-reply">
          {copy('Trả lời học viên', 'Reply to learner')}
        </label>
        <textarea
          id="support-reply"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          disabled={sending || loading}
          rows={3}
          maxLength={2000}
          placeholder={copy('Viết phản hồi của bạn…', 'Write your reply…')}
          className="w-full resize-y rounded-xl border border-line bg-paper p-3 text-ink"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-ink-muted">{draft.length}/2000</span>
          <Button type="submit" variant="primary" disabled={sending || loading || !draft.trim()}>
            {sending ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />}
            {copy(sending ? 'Đang gửi…' : 'Gửi trả lời', sending ? 'Sending…' : 'Send reply')}
          </Button>
        </div>
      </form>
    </div>
  );
}
