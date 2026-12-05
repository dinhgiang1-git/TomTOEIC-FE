'use client';

import { ImagePlus, Maximize2, MessageCircle, Minimize2, Send, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { usePreferences } from './preferences-provider';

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
        const { data, error } = await client.from('support_messages')
          .select('id, sender, body, image').eq('user_id', userId)
          .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(30);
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
      const { error } = await supabase.from('support_messages').insert({ user_id: userId, body, image: attachment?.data ?? null });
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

  return <div className="support-chat">
    <button ref={launcher} type="button" className="button support-chat-launcher"
      aria-expanded={open} aria-controls={open ? 'support-chat-panel' : undefined}
      onClick={() => open ? close() : setOpen(true)}>
      <MessageCircle size={20} aria-hidden="true" />{open ? ui('chatMinimize') : ui('chatOpen')}
    </button>
    {open && <section ref={panel} tabIndex={-1} className={`support-chat-panel${expanded ? ' support-chat-panel--expanded' : ''}`}
      id="support-chat-panel" role="dialog" aria-labelledby="support-chat-title"
      onKeyDown={event => { if (event.key === 'Escape') close(); }}>
      <header className="support-chat-header">
        <h2 id="support-chat-title">{ui('chatTitle')}</h2>
        <button type="button" className="support-chat-icon" aria-label={expanded ? ui('chatShrink') : ui('chatExpand')}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
        </button>
        <button type="button" className="support-chat-icon" aria-label={ui('chatClose')} onClick={close}><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="support-chat-log" ref={log} role="log" aria-label={ui('chatLog')}>
        {messages.length ? messages.map(message => <div key={message.id} className="support-chat-message" data-sender={message.sender}>
          <span className="sr-only">{message.sender === 'learner' ? ui('chatYou') : ui('chatSupport')}</span>
          {message.body && <p>{message.body}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {message.image && <img src={message.image} alt={ui('chatImage')} />}
        </div>) : <p className="support-chat-empty">{ui('chatGreeting')}</p>}
      </div>
      <form className="support-chat-form" onSubmit={send}>
        {!supabase ? <p className="support-chat-note">{ui('chatOffline')}</p> :
          !userId ? <p className="support-chat-note"><Link href="/tai-khoan/" onClick={close}>{t.login}</Link>{' '}{ui('chatLoginNote')}</p> : null}
        {loadError && <p className="support-chat-note" role="status">{ui('chatLoadError')}</p>}
        {error && <p className="support-chat-note" role="alert">{ui(error)}</p>}
        {attachment && <div className="support-chat-attachment">
          <span>{attachment.name}</span>
          <button type="button" className="support-chat-icon" aria-label={ui('chatRemoveImage')} disabled={sending} onClick={() => setAttachment(null)}><X size={16} aria-hidden="true" /></button>
        </div>}
        <div className="support-chat-composer">
          <input id="support-chat-file" className="sr-only" type="file" accept="image/png,image/jpeg,image/webp"
            aria-label={ui('chatAttach')} disabled={!canSend || sending || reading} onChange={attachImage} />
          <label className="button secondary support-chat-attach" htmlFor="support-chat-file" title={ui('chatAttach')}><ImagePlus size={19} aria-hidden="true" /></label>
          <textarea aria-label={ui('chatInput')} placeholder={ui('chatPlaceholder')} rows={1} maxLength={2000}
            disabled={sending} value={draft} onChange={event => setDraft(event.target.value)} />
          <button type="submit" className="button primary support-chat-send" aria-label={sending ? ui('chatSending') : ui('chatSend')}
            disabled={!canSend || sending || reading || (!draft.trim() && !attachment)}><Send size={18} aria-hidden="true" /></button>
        </div>
      </form>
    </section>}
  </div>;
}
