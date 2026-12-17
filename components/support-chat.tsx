'use client';

import {
  Check,
  Headphones,
  Loader2,
  ImagePlus,
  Maximize2,
  MessageCircle,
  Minimize2,
  Send,
  X,
} from 'lucide-react';
import Link from 'next/link';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  loadSupportMessages,
  markSupportRead,
  supportRequest,
  mergeSupportMessages,
  sendSupportMessage,
  type SupportDraft,
  type SupportMessage,
} from '../lib/support-api';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';

type ChatError = 'chatImageLimit' | 'chatImageError' | 'chatSendError';

export function SupportChat({
  userId,
  open: controlledOpen,
  onOpenChange,
  hidden = false,
}: {
  userId?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hidden?: boolean;
}) {
  const { t, ui, preferences } = usePreferences();
  const en = preferences.language === 'en';
  const copy = (vi: string, english: string) => (en ? english : vi);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = !hidden && (controlledOpen ?? internalOpen);
  function setOpen(value: boolean) {
    if (controlledOpen === undefined) setInternalOpen(value);
    onOpenChange?.(value);
  }
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; data: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);
  const readThrough = useRef('');
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<ChatError | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [nextBefore, setNextBefore] = useState<string | undefined>();
  const [loadingOlder, setLoadingOlder] = useState(false);
  const historyLoaded = useRef(false);
  const mounted = useRef(true);
  const requests = useRef(new Set<AbortController>());
  const fileReader = useRef<FileReader | null>(null);
  const retryDraft = useRef<SupportDraft | null>(null);
  const historyScroll = useRef<{ height: number; top: number } | null>(null);
  const canSend = Boolean(userId);
  const followLatest = useRef(true);
  const lastMessage = messages.at(-1)?.id;

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  useEffect(() => {
    if (open && followLatest.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [open, lastMessage]);

  useEffect(() => {
    mounted.current = true;
    const pending = requests.current;
    return () => {
      mounted.current = false;
      pending.forEach(controller => controller.abort());
      fileReader.current?.abort();
    };
  }, []);

  useLayoutEffect(() => {
    const previous = historyScroll.current;
    if (previous && log.current) {
      log.current.scrollTop = previous.top + log.current.scrollHeight - previous.height;
      historyScroll.current = null;
    }
  }, [messages]);

  useEffect(() => {
    if (!userId || open) return;
    const controller = new AbortController();
    let pending = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function pollUnread() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const result = await supportRequest<{ unreadCount: number }>(
          '/api/support/unread',
          AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
        );
        if (!controller.signal.aborted) setUnread(result.unreadCount);
      } catch {
        /* Opening chat exposes connection errors and a retry action. */
      } finally {
        pending = false;
      }
    }

    function stopTimer() {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    }

    function startPolling() {
      if (document.hidden || controller.signal.aborted) return;
      void pollUnread();
      if (timer === null) timer = setInterval(pollUnread, 15000);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        stopTimer();
      } else {
        startPolling();
      }
    }

    startPolling();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      controller.abort();
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [userId, open]);

  useEffect(() => {
    if (!open || !userId) return;
    let active = true;
    let pending = false;
    let timer: number | null = null;
    const controller = new AbortController();
    requests.current.add(controller);

    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const page = await loadSupportMessages(
          AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
        );
        if (active) {
          setLoadError(false);
          setLoading(false);
          setMessages(current => mergeSupportMessages(current, page.items));
          if (!historyLoaded.current) {
            setNextBefore(page.hasMore ? (page.nextBefore ?? undefined) : undefined);
            historyLoaded.current = true;
          }
          const latest = page.items.at(-1)?.id;
          if (latest && readThrough.current !== latest) {
            await markSupportRead(latest, controller.signal);
            if (active) {
              readThrough.current = latest;
              setUnread(0);
            }
          }
        }
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
        pending = false;
      }
    }

    function stopTimer() {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    }

    function startPolling() {
      if (document.hidden || !active) return;
      void load();
      if (timer === null) timer = window.setInterval(load, 15000);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        stopTimer();
      } else {
        startPolling();
      }
    }

    startPolling();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      controller.abort();
      requests.current.delete(controller);
      stopTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [open, userId, revision]);

  async function loadOlder() {
    if (!nextBefore || loadingOlder) return;
    setLoadingOlder(true);
    const controller = new AbortController();
    requests.current.add(controller);
    try {
      const page = await loadSupportMessages(
        AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        nextBefore
      );
      if (!mounted.current) return;
      if (log.current)
        historyScroll.current = { height: log.current.scrollHeight, top: log.current.scrollTop };
      setMessages(current => mergeSupportMessages(current, page.items));
      setNextBefore(page.hasMore ? (page.nextBefore ?? undefined) : undefined);
      setLoadError(false);
    } catch {
      if (mounted.current) setLoadError(true);
    } finally {
      requests.current.delete(controller);
      if (mounted.current) setLoadingOlder(false);
    }
  }

  function close() {
    setOpen(false);
    launcher.current?.focus();
  }

  function attachImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      setError('chatImageLimit');
      return;
    }
    setError(null);
    setReading(true);
    fileReader.current?.abort();
    const reader = new FileReader();
    fileReader.current = reader;
    reader.onload = () => {
      if (mounted.current && typeof reader.result === 'string')
        setAttachment({ name: file.name, data: reader.result });
    };
    reader.onerror = () => {
      if (mounted.current) setError('chatImageError');
    };
    reader.onloadend = () => {
      if (mounted.current) setReading(false);
    };
    reader.readAsDataURL(file);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!userId || sending || reading || (!body && !attachment)) return;
    setSending(true);
    setError(null);
    const controller = new AbortController();
    requests.current.add(controller);
    try {
      const image = attachment?.data ?? null;
      if (
        !retryDraft.current ||
        retryDraft.current.body !== body ||
        retryDraft.current.image !== image
      ) {
        retryDraft.current = { body, image, requestId: crypto.randomUUID() };
      }
      const message = await sendSupportMessage(
        retryDraft.current,
        AbortSignal.any([controller.signal, AbortSignal.timeout(20000)])
      );
      if (!mounted.current) return;
      followLatest.current = true;
      setMessages(current => mergeSupportMessages(current, [message]));
      setDraft('');
      setAttachment(null);
      retryDraft.current = null;
      setRevision(value => value + 1);
    } catch {
      if (mounted.current) setError('chatSendError');
    } finally {
      requests.current.delete(controller);
      if (mounted.current) setSending(false);
    }
  }

  const headerIconClass =
    'grid h-8 w-8 shrink-0 place-items-center rounded-[0.4rem] border-0 bg-transparent p-0 text-inherit hover:bg-[color-mix(in_srgb,currentColor_14%,transparent)]';

  return (
    <div
      hidden={hidden}
      data-dict-ignore
      className="support-chat-root [--chat-right:max(0.85rem,env(safe-area-inset-right))] [--chat-bottom:max(0.85rem,env(safe-area-inset-bottom))] [--chat-header:#1e293f] fixed right-[var(--chat-right)] bottom-[var(--chat-bottom)] z-[5]"
    >
      <Button
        ref={launcher}
        variant="dark"
        aria-label={open ? ui('chatMinimize') : ui('chatOpen')}
        aria-expanded={open}
        aria-controls={open ? 'support-chat-panel' : undefined}
        onClick={() => {
          if (open) close();
          else {
            followLatest.current = true;
            setOpen(true);
          }
        }}
        size="sm"
        className="utility-launcher rounded-[0.65rem] border-0 shadow-[0_3px_9px_rgb(15_25_43/0.18)]"
      >
        <MessageCircle size={16} aria-hidden="true" />
        <span className="utility-launcher-label">{open ? ui('chatMinimize') : ui('chatOpen')}</span>
        {unread > 0 && (
          <span
            aria-label={copy(`${unread} phản hồi chưa đọc`, `${unread} unread replies`)}
            className="absolute -right-1 -top-1 rounded-full bg-[#f5dc9b] px-2 text-xs font-bold text-[#1e293f]"
          >
            {unread}
          </span>
        )}
      </Button>
      {open && (
        <section
          ref={panel}
          tabIndex={-1}
          id="support-chat-panel"
          role="dialog"
          aria-labelledby="support-chat-title"
          onKeyDown={event => {
            if (event.key === 'Escape') close();
          }}
          className={cx(
            'sketch-surface max-w-[calc(100vw-var(--chat-right)-2rem)] absolute right-0 bottom-[calc(100%+0.65rem)] grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-[1.15rem] border border-edge bg-surface shadow-[0_16px_50px_rgb(15_25_43/0.22)] dark:border-edge/85',
            expanded
              ? 'h-[min(43rem,calc(100dvh-var(--chat-bottom)-4.5rem))] w-[min(38rem,calc(100vw-var(--chat-right)-0.85rem))]'
              : 'h-[min(34rem,calc(100dvh-var(--chat-bottom)-4.5rem))] w-[min(25rem,calc(100vw-var(--chat-right)-0.85rem))]'
          )}
        >
          <header className="flex items-center gap-2 bg-[var(--chat-header)] py-4 pr-3 pl-4 text-[#fff5df]">
            <span className="mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10">
              <Headphones size={21} />
            </span>
            <h2 id="support-chat-title" className="m-0 min-w-0 flex-1 text-[1.08rem] font-bold">
              {copy('Nhắn với TomTOEIC', 'Message TomTOEIC')}
              <span className="mt-0.5 block text-xs font-normal text-white/70">
                {copy('Hỗ trợ học tập & lắng nghe góp ý', 'Study support & feedback')}
              </span>
            </h2>
            <button
              type="button"
              className={headerIconClass}
              aria-label={expanded ? ui('chatShrink') : ui('chatExpand')}
              onClick={() => setExpanded(value => !value)}
            >
              {expanded ? (
                <Minimize2 size={18} aria-hidden="true" />
              ) : (
                <Maximize2 size={18} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className={headerIconClass}
              aria-label={ui('chatClose')}
              onClick={close}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          <div
            className="flex min-h-0 flex-col gap-[0.65rem] overflow-y-auto bg-paper p-4"
            ref={log}
            onScroll={event => {
              const element = event.currentTarget;
              followLatest.current =
                element.scrollHeight - element.scrollTop - element.clientHeight < 64;
            }}
            role="log"
            aria-label={ui('chatLog')}
          >
            {nextBefore && (
              <Button
                variant="ghost"
                size="sm"
                disabled={loadingOlder}
                onClick={() => void loadOlder()}
              >
                {ui(loadingOlder ? 'chatLoadingOlder' : 'chatLoadOlder')}
              </Button>
            )}
            {messages.length ? (
              messages.map(message => (
                <div
                  key={message.id}
                  data-sender={message.sender}
                  className={cx(
                    'max-w-[86%] rounded-2xl px-4 py-3 [overflow-wrap:anywhere]',
                    message.sender === 'learner'
                      ? 'self-end rounded-br-sm bg-accent text-accent-ink'
                      : 'self-start rounded-bl-sm border border-line bg-surface'
                  )}
                >
                  <span className="mb-1 block text-xs font-semibold opacity-65">
                    {message.sender === 'learner' ? ui('chatYou') : ui('chatSupport')}
                  </span>
                  {message.body && <p className="m-0 whitespace-pre-wrap">{message.body}</p>}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {message.image && (
                    <img
                      src={message.image}
                      alt={ui('chatImage')}
                      className="mt-[0.2rem] block max-h-48 w-auto max-w-full rounded-[0.35rem]"
                    />
                  )}
                  <time
                    dateTime={message.createdAt}
                    className="mt-2 flex items-center justify-end gap-1 text-xs opacity-65"
                  >
                    {message.sender === 'learner' && <Check size={12} />}
                    {new Date(message.createdAt).toLocaleTimeString(en ? 'en' : 'vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </div>
              ))
            ) : loading && userId ? (
              <p role="status" className="m-auto flex items-center gap-2 text-ui text-ink-muted">
                <Loader2 size={17} className="animate-spin" />
                {copy('Đang tải hội thoại…', 'Loading conversation…')}
              </p>
            ) : (
              <div className="m-auto flex flex-col items-center gap-3 px-3 py-6 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-accent/45 text-link">
                  <MessageCircle size={30} />
                </span>
                <h3 className="m-0 text-xl font-bold">
                  {copy('TomTOEIC nghe bạn đây!', 'We’re here to help!')}
                </h3>
                <p className="m-0 max-w-xs text-ui text-ink-muted">
                  {copy(
                    'Bạn gặp khó khăn khi học hay có ý tưởng muốn chia sẻ? Hãy để lại lời nhắn cho chúng tôi.',
                    'Need help studying or have an idea? Leave us a message.'
                  )}
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {[
                    copy('Tôi cần hỗ trợ học tập', 'I need study support'),
                    copy('Tôi muốn báo lỗi', 'I found a bug'),
                    copy('Tôi có góp ý', 'I have feedback'),
                  ].map(text => (
                    <button
                      key={text}
                      type="button"
                      disabled={!userId}
                      onClick={() => {
                        setDraft(text);
                        panel.current?.querySelector('textarea')?.focus();
                      }}
                      className="rounded-full border border-line bg-surface px-3 py-2 text-xs hover:bg-accent disabled:opacity-50"
                    >
                      {text}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <form className="border-t border-line bg-surface p-3" onSubmit={send}>
            {!userId ? (
              <p className="mx-[0.15rem] mt-0 mb-[0.45rem] text-ui text-ink-muted">
                <Link href="/tai-khoan/" onClick={close} className="text-link">
                  {t.login}
                </Link>{' '}
                {ui('chatLoginNote')}
              </p>
            ) : null}
            {loadError && (
              <p className="mx-[0.15rem] mt-0 mb-[0.45rem] text-ui text-ink-muted" role="status">
                {ui('chatLoadError')}{' '}
                <button
                  type="button"
                  className="font-semibold text-link underline"
                  onClick={() => setRevision(n => n + 1)}
                >
                  {copy('Thử lại', 'Retry')}
                </button>
              </p>
            )}
            {error && (
              <p className="mx-[0.15rem] mt-0 mb-[0.45rem] text-ui text-ink-muted" role="alert">
                {ui(error)}
              </p>
            )}
            {attachment && (
              <div className="mb-[0.4rem] flex items-center justify-between gap-[0.4rem] rounded-[0.35rem] bg-surface-muted px-[0.45rem]">
                <span className="overflow-hidden text-ellipsis whitespace-nowrap">
                  {attachment.name}
                </span>
                <button
                  type="button"
                  className={headerIconClass}
                  aria-label={ui('chatRemoveImage')}
                  disabled={sending}
                  onClick={() => setAttachment(null)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            )}
            <div className="grid grid-cols-[var(--ctrl-h-md)_minmax(0,1fr)_var(--ctrl-h-md)] gap-[0.45rem] [--composer-height:var(--ctrl-h-md)]">
              <input
                id="support-chat-file"
                className="peer sr-only"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label={ui('chatAttach')}
                disabled={!canSend || sending || reading}
                onChange={attachImage}
              />
              <label
                className="inline-flex min-h-[var(--ctrl-h-md)] w-full items-center justify-center rounded-[0.45rem] border border-edge bg-surface p-0 text-ink shadow-none hover:bg-accent hover:text-accent-ink peer-enabled:cursor-pointer peer-disabled:cursor-default peer-disabled:opacity-55 peer-focus-visible:outline-2 peer-focus-visible:outline-focus peer-focus-visible:outline-offset-2"
                htmlFor="support-chat-file"
                title={ui('chatAttach')}
              >
                <ImagePlus size={19} aria-hidden="true" />
              </label>
              <textarea
                aria-label={ui('chatInput')}
                placeholder={ui('chatPlaceholder')}
                rows={1}
                maxLength={2000}
                disabled={!canSend || sending}
                value={draft}
                onChange={event => setDraft(event.target.value)}
                className="min-h-[var(--ctrl-h-md)] w-full resize-none rounded-[0.45rem] border border-edge bg-paper px-[0.65rem] py-[calc((var(--composer-height)-1.25em-2px)/2)] font-inherit leading-[1.25] text-ink"
              />
              <Button
                type="submit"
                variant="primary"
                aria-label={sending ? ui('chatSending') : ui('chatSend')}
                disabled={!canSend || sending || reading || (!draft.trim() && !attachment)}
                className="min-h-[var(--ctrl-h-md)] w-full rounded-[0.45rem] border p-0 shadow-none hover:transform-none active:transform-none"
              >
                {sending ? (
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send size={18} aria-hidden="true" />
                )}
              </Button>
            </div>
            <p className="mb-0 mt-2 text-center text-xs text-ink-muted">
              {copy(
                'Chúng tôi sẽ phản hồi tại đây. Bạn có thể quay lại sau.',
                'We’ll reply here. You can return later.'
              )}
            </p>
          </form>
        </section>
      )}
    </div>
  );
}
