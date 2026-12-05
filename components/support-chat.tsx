'use client';

import { ImagePlus, Maximize2, MessageCircle, Minimize2, Send, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

type Message = { id: string; sender: 'learner' | 'support'; body: string; image: string | null };

export function SupportChat({ userId }: { userId?: string }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; data: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState('');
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
      setError('Chọn ảnh PNG, JPG hoặc WebP tối đa 1 MB.');
      return;
    }
    setError('');
    setReading(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAttachment({ name: file.name, data: reader.result });
    };
    reader.onerror = () => setError('Không đọc được ảnh này. Bạn hãy thử chọn lại.');
    reader.onloadend = () => setReading(false);
    reader.readAsDataURL(file);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!supabase || !userId || sending || reading || (!body && !attachment)) return;
    setSending(true);
    setError('');
    try {
      const { error } = await supabase.from('support_messages').insert({ user_id: userId, body, image: attachment?.data ?? null });
      if (error) throw error;
      setDraft('');
      setAttachment(null);
      setRevision(value => value + 1);
    } catch {
      setError('Chưa gửi được tin nhắn. Bạn hãy thử lại.');
    } finally {
      setSending(false);
    }
  }

  return <div className="support-chat">
    <button ref={launcher} type="button" className="button support-chat-launcher"
      aria-expanded={open} aria-controls={open ? 'support-chat-panel' : undefined}
      onClick={() => open ? close() : setOpen(true)}>
      <MessageCircle size={20} aria-hidden="true" />{open ? 'Thu gọn' : 'Nhắn tin'}
    </button>
    {open && <section ref={panel} tabIndex={-1} className={`support-chat-panel${expanded ? ' support-chat-panel--expanded' : ''}`}
      id="support-chat-panel" role="dialog" aria-labelledby="support-chat-title"
      onKeyDown={event => { if (event.key === 'Escape') close(); }}>
      <header className="support-chat-header">
        <h2 id="support-chat-title">Hỗ trợ và góp ý</h2>
        <button type="button" className="support-chat-icon" aria-label={expanded ? 'Thu về kích thước nhỏ' : 'Mở rộng khung chat'}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
        </button>
        <button type="button" className="support-chat-icon" aria-label="Đóng khung chat" onClick={close}><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="support-chat-log" ref={log} role="log" aria-label="Cuộc trò chuyện">
        {messages.length ? messages.map(message => <div key={message.id} className="support-chat-message" data-sender={message.sender}>
          <span className="sr-only">{message.sender === 'learner' ? 'Bạn' : 'Hỗ trợ TomTOEIC'}</span>
          {message.body && <p>{message.body}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {message.image && <img src={message.image} alt="Ảnh đính kèm trong tin nhắn" />}
        </div>) : <p className="support-chat-empty">Chào bạn! Gửi câu hỏi hoặc góp ý cho TomTOEIC nhé.</p>}
      </div>
      <form className="support-chat-form" onSubmit={send}>
        {!supabase ? <p className="support-chat-note">Kênh nhận tin chưa được kết nối.</p> :
          !userId ? <p className="support-chat-note"><Link href="/tai-khoan/" onClick={close}>Đăng nhập</Link> để gửi và xem phản hồi.</p> : null}
        {loadError && <p className="support-chat-note" role="status">Chưa tải được cuộc trò chuyện.</p>}
        {error && <p className="support-chat-note" role="alert">{error}</p>}
        {attachment && <div className="support-chat-attachment">
          <span>{attachment.name}</span>
          <button type="button" className="support-chat-icon" aria-label="Bỏ ảnh đính kèm" disabled={sending} onClick={() => setAttachment(null)}><X size={16} aria-hidden="true" /></button>
        </div>}
        <div className="support-chat-composer">
          <input id="support-chat-file" className="sr-only" type="file" accept="image/png,image/jpeg,image/webp"
            aria-label="Đính kèm ảnh" disabled={!canSend || sending || reading} onChange={attachImage} />
          <label className="button secondary support-chat-attach" htmlFor="support-chat-file" title="Đính kèm ảnh"><ImagePlus size={19} aria-hidden="true" /></label>
          <textarea aria-label="Nội dung tin nhắn" placeholder="Nhập tin nhắn…" rows={1} maxLength={2000}
            disabled={sending} value={draft} onChange={event => setDraft(event.target.value)} />
          <button type="submit" className="button primary support-chat-send" aria-label={sending ? 'Đang gửi' : 'Gửi tin nhắn'}
            disabled={!canSend || sending || reading || (!draft.trim() && !attachment)}><Send size={18} aria-hidden="true" /></button>
        </div>
      </form>
    </section>}
  </div>;
}
