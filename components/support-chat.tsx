'use client';

import { ImagePlus, Maximize2, MessageCircle, Minimize2, Send, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';

type ChatError = 'chatImageLimit' | 'chatImageError' | 'chatSendError';

type Message = { id: string; sender: 'learner' | 'support'; body: string; image: string | null };

export function SupportChat({ userId }: { userId?: string }) {
  const { t, ui } = usePreferences();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; data: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<ChatError | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const canSend = Boolean(supabase && userId);
  const lastMessage = messages.at(-1)?.id;

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, lastMessage]);

  useEffect(() => {
    const client = supabase;
    if (!open || !client || !userId) return;
    let active = true;
    let pending = false;

    async function load() {
      if (pending || document.hidden || !client) return;
      pending = true;
      try {
        const { data, error } = await client
          .from('support_messages')
          .select('id, sender, body, image')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(30);
        if (error) throw error;
        if (active) {
          setLoadError(false);
          setMessages(data.reverse());
        }
      } catch {
        if (active) setLoadError(true);
      } finally {
        pending = false;
      }
    }

    void load();
    const timer = window.setInterval(load, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [open, userId, revision]);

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
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAttachment({ name: file.name, data: reader.result });
    };
    reader.onerror = () => setError('chatImageError');
    reader.onloadend = () => setReading(false);
    reader.readAsDataURL(file);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!supabase || !userId || sending || reading || (!body && !attachment)) return;
    setSending(true);
    setError(null);
    try {
      const { error } = await supabase.from('support_messages').insert({
        user_id: userId,
        body,
        image: attachment?.data ?? null,
      });
      if (error) throw error;
      setDraft('');
      setAttachment(null);
      setRevision(value => value + 1);
    } catch {
      setError('chatSendError');
    } finally {
      setSending(false);
    }
  }

  const headerIconClass =
    'grid h-8 w-8 place-items-center rounded-[0.4rem] border-0 bg-transparent p-0 text-inherit hover:bg-[color-mix(in_srgb,currentColor_14%,transparent)]';

  return (
    <div className="[--chat-right:max(0.85rem,env(safe-area-inset-right))] [--chat-bottom:max(0.85rem,env(safe-area-inset-bottom))] [--chat-header:#182942] fixed right-[var(--chat-right)] bottom-[var(--chat-bottom)] z-[5]">
      <Button
        ref={launcher}
        variant="dark"
        aria-expanded={open}
        aria-controls={open ? 'support-chat-panel' : undefined}
        onClick={() => (open ? close() : setOpen(true))}
        className="rounded-[0.65rem] border-0 px-[0.8rem] shadow-[0_3px_9px_rgb(15_25_43/0.18)]"
      >
        <MessageCircle size={20} aria-hidden="true" />
        {open ? ui('chatMinimize') : ui('chatOpen')}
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
            'absolute right-0 bottom-[calc(100%+0.65rem)] grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-[0.85rem] border border-edge bg-surface shadow-card',
            expanded
              ? 'h-[min(43rem,calc(100dvh-var(--chat-bottom)-4.5rem))] w-[min(38rem,calc(100vw-var(--chat-right)-0.85rem))]'
              : 'h-[min(31rem,calc(100dvh-var(--chat-bottom)-4.5rem))] w-[min(24rem,calc(100vw-var(--chat-right)-0.85rem))]',
          )}
        >
          <header className="flex items-center gap-1 bg-[var(--chat-header)] py-2 pr-[0.65rem] pl-4 text-[#fff5df]">
            <h2 id="support-chat-title" className="m-0 flex-1 text-[1.08rem] font-bold">
              {ui('chatTitle')}
            </h2>
            <button
              type="button"
              className={headerIconClass}
              aria-label={expanded ? ui('chatShrink') : ui('chatExpand')}
              onClick={() => setExpanded(value => !value)}
            >
              {expanded ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
            </button>
            <button type="button" className={headerIconClass} aria-label={ui('chatClose')} onClick={close}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          <div className="flex min-h-0 flex-col gap-[0.65rem] overflow-y-auto p-[0.85rem]" ref={log} role="log" aria-label={ui('chatLog')}>
            {messages.length ? (
              messages.map(message => (
                <div
                  key={message.id}
                  data-sender={message.sender}
                  className={cx(
                    'max-w-[86%] rounded-[0.65rem] px-3 py-2 [overflow-wrap:anywhere]',
                    message.sender === 'learner' ? 'self-end bg-accent text-accent-ink' : 'self-start bg-surface-muted',
                  )}
                >
                  <span className="sr-only">{message.sender === 'learner' ? ui('chatYou') : ui('chatSupport')}</span>
                  {message.body && <p className="m-0 whitespace-pre-wrap">{message.body}</p>}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {message.image && <img src={message.image} alt={ui('chatImage')} className="mt-[0.2rem] block max-h-48 w-auto max-w-full rounded-[0.35rem]" />}
                </div>
              ))
            ) : (
              <p className="m-auto text-center text-ink-muted">{ui('chatGreeting')}</p>
            )}
          </div>
          <form className="border-t border-line p-[0.55rem]" onSubmit={send}>
            {!supabase ? (
              <p className="mx-[0.15rem] mt-0 mb-[0.45rem] text-ui text-ink-muted">{ui('chatOffline')}</p>
            ) : !userId ? (
              <p className="mx-[0.15rem] mt-0 mb-[0.45rem] text-ui text-ink-muted">
                <Link href="/tai-khoan/" onClick={close} className="text-link">
                  {t.login}
                </Link>{' '}
                {ui('chatLoginNote')}
              </p>
            ) : null}
            {loadError && (
              <p className="mx-[0.15rem] mt-0 mb-[0.45rem] text-ui text-ink-muted" role="status">
                {ui('chatLoadError')}
              </p>
            )}
            {error && (
              <p className="mx-[0.15rem] mt-0 mb-[0.45rem] text-ui text-ink-muted" role="alert">
                {ui(error)}
              </p>
            )}
            {attachment && (
              <div className="mb-[0.4rem] flex items-center justify-between gap-[0.4rem] rounded-[0.35rem] bg-surface-muted px-[0.45rem]">
                <span className="overflow-hidden text-ellipsis whitespace-nowrap">{attachment.name}</span>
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
            <div className="grid grid-cols-[3rem_minmax(0,1fr)_3rem] gap-[0.45rem] [--composer-height:3rem]">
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
                className="inline-flex h-12 w-full items-center justify-center rounded-[0.45rem] border border-edge bg-surface p-0 text-ink shadow-none hover:bg-accent hover:text-accent-ink peer-enabled:cursor-pointer peer-disabled:cursor-default peer-disabled:opacity-55 peer-focus-visible:outline-3 peer-focus-visible:outline-focus peer-focus-visible:outline-offset-2"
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
                disabled={sending}
                value={draft}
                onChange={event => setDraft(event.target.value)}
                className="h-12 w-full resize-none rounded-[0.45rem] border border-edge bg-paper px-[0.65rem] py-[calc((var(--composer-height)-1.25em-2px)/2)] font-inherit leading-[1.25] text-ink"
              />
              <Button
                type="submit"
                variant="primary"
                aria-label={sending ? ui('chatSending') : ui('chatSend')}
                disabled={!canSend || sending || reading || (!draft.trim() && !attachment)}
                className="h-12 min-h-0 w-full rounded-[0.45rem] border p-0 shadow-none hover:transform-none active:transform-none"
              >
                <Send size={18} aria-hidden="true" />
              </Button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
