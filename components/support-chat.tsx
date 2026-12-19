'use client';

import {
  Check,
  BookOpen,
  Bug,
  ChevronRight,
  CircleUserRound,
  Lightbulb,
  Loader2,
  ImagePlus,
  Maximize2,
  MessageCircle,
  Minimize2,
  Send,
  X,
} from 'lucide-react';
import Image from 'next/image';
import TextareaAutosize from 'react-textarea-autosize';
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
  const { ui, preferences } = usePreferences();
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
  const input = useRef<HTMLTextAreaElement>(null);
  const topics = [
    {
      Icon: BookOpen,
      title: copy('Hỏi về bài học', 'Study questions'),
      hint: copy('Đáp án, cách giải hoặc lộ trình học', 'Answers, explanations or study plans'),
      starter: copy('Mình muốn hỏi về ', 'I have a question about '),
    },
    {
      Icon: CircleUserRound,
      title: copy('Tài khoản và hội viên', 'Account and membership'),
      hint: copy('Đăng nhập, thanh toán hoặc quyền lợi', 'Sign-in, payments or benefits'),
      starter: copy('Mình cần hỗ trợ về ', 'I need help with '),
    },
    {
      Icon: Bug,
      title: copy('Báo lỗi', 'Report a problem'),
      hint: copy('Gửi kèm ảnh màn hình nếu có', 'Include a screenshot if you have one'),
      starter: copy('Mình gặp lỗi khi ', 'I ran into a problem when '),
    },
    {
      Icon: Lightbulb,
      title: copy('Góp ý cho TomTOEIC', 'Share feedback'),
      hint: copy('Đề xuất nội dung hoặc tính năng', 'Suggest a lesson or feature'),
      starter: copy('Mình đề xuất ', 'I would like to suggest '),
    },
  ];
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
    if (open && lastMessage && followLatest.current && log.current)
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
    const activeRequests = requests.current;
    activeRequests.add(controller);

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
      activeRequests.delete(controller);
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
      className="support-chat-root [--chat-right:max(0.85rem,env(safe-area-inset-right))] [--chat-bottom:max(0.85rem,env(safe-area-inset-bottom))] fixed right-[var(--chat-right)] bottom-[var(--chat-bottom)] z-[5]"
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
            'sketch-surface absolute right-0 bottom-[calc(100%+0.65rem)] grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-[1.15rem] border border-edge/35 bg-surface shadow-[0_12px_44px_rgb(15_25_43/0.2)]',
            expanded
              ? 'h-[min(43rem,calc(100dvh-var(--chat-bottom)-4.5rem))] w-[min(38rem,calc(100vw-var(--chat-right)-0.85rem))]'
              : 'h-[min(34rem,calc(100dvh-var(--chat-bottom)-4.5rem))] w-[min(25rem,calc(100vw-var(--chat-right)-0.85rem))]'
          )}
        >
          <header className="flex items-center gap-1 border-b border-edge/15 bg-surface py-3 pr-2 pl-4">
            <Image
              src="/brand/tom-toeic-avatar-stylized.webp"
              alt=""
              width={36}
              height={36}
              className="mr-1.5 size-9 shrink-0 object-contain"
            />
            <h2
              id="support-chat-title"
              className="m-0 min-w-0 flex-1 text-base font-bold leading-tight"
            >
              {copy('Hỗ trợ TomTOEIC', 'TomTOEIC Support')}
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
            className="flex min-h-0 flex-col gap-[0.65rem] overflow-y-auto overscroll-contain bg-paper p-4"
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
              <div className="mx-auto my-auto grid w-full max-w-md shrink-0 gap-3 text-left">
                <h3 className="m-0 text-lg font-bold leading-tight">
                  {copy('Bạn cần giúp gì?', 'How can we help?')}
                </h3>
                <div className="divide-y divide-edge/15 overflow-hidden rounded-xl border border-edge/20 bg-surface">
                  {topics.map(({ Icon, title, hint, starter }) => {
                    const row = (
                      <>
                        <Icon size={19} aria-hidden="true" className="shrink-0 text-link" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-ui font-semibold">{title}</span>
                          <span className="block text-xs leading-snug text-ink-muted">{hint}</span>
                        </span>
                        {canSend && (
                          <ChevronRight size={16} aria-hidden="true" className="text-ink-muted" />
                        )}
                      </>
                    );
                    const layout = 'flex w-full items-center gap-3 px-3 py-2.5 text-left';
                    return canSend ? (
                      <button
                        key={title}
                        type="button"
                        disabled={sending}
                        className={cx(
                          layout,
                          'cursor-pointer hover:bg-link/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-link'
                        )}
                        onClick={() => {
                          if (!draft.trim() || topics.some(topic => topic.starter === draft))
                            setDraft(starter);
                          input.current?.focus();
                        }}
                      >
                        {row}
                      </button>
                    ) : (
                      <div key={title} className={layout}>
                        {row}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          {!userId ? (
            <div className="border-t border-edge/15 p-4 text-center">
              <Link
                href="/tai-khoan/"
                onClick={close}
                className="block rounded-xl bg-action px-3 py-2.5 text-ui font-bold text-action-ink"
              >
                {copy('Đăng nhập để nhắn tin', 'Sign in to message us')}
              </Link>
              <p className="mt-2 mb-0 text-xs text-ink-muted">
                {copy(
                  'Bạn có thể quay lại đây để xem phản hồi.',
                  'Come back here to read our reply.'
                )}
              </p>
            </div>
          ) : (
            <form className="border-t border-edge/15 bg-surface p-3" onSubmit={send}>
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
              <div className="rounded-xl border border-edge/35 bg-surface p-2 focus-within:border-link focus-within:ring-2 focus-within:ring-link/10">
                <TextareaAutosize
                  ref={input}
                  aria-label={ui('chatInput')}
                  placeholder={copy('Viết tin nhắn cho TomTOEIC…', 'Write to TomTOEIC…')}
                  minRows={2}
                  maxRows={4}
                  maxLength={2000}
                  disabled={sending}
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  className="block w-full resize-none border-0 bg-transparent px-1 py-0.5 text-ui leading-5 text-ink outline-none focus-visible:outline-none"
                />
                <div className="mt-1 flex items-center justify-between gap-2">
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
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-1.5 text-xs font-medium text-ink-muted hover:bg-link/5 hover:text-link peer-enabled:cursor-pointer peer-disabled:opacity-55 peer-focus-visible:outline-2 peer-focus-visible:outline-focus"
                    htmlFor="support-chat-file"
                    title={ui('chatAttach')}
                  >
                    <ImagePlus size={17} aria-hidden="true" />
                    {copy('Thêm ảnh', 'Add image')}
                  </label>
                  <Button
                    size="sm"
                    type="submit"
                    variant="primary"
                    aria-label={sending ? ui('chatSending') : ui('chatSend')}
                    disabled={!canSend || sending || reading || (!draft.trim() && !attachment)}
                    className="rounded-lg px-4 shadow-none"
                  >
                    {copy('Gửi', 'Send')}
                    {sending ? (
                      <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Send size={15} aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </div>
              <p className="mb-0 mt-2 text-center text-xs text-ink-muted">
                {copy(
                  'TomTOEIC sẽ trả lời trong cuộc trò chuyện này.',
                  'TomTOEIC will reply in this chat.'
                )}
              </p>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
