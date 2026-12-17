'use client';

import { useEffect, useId, useRef, useState } from 'react';
import TextareaAutosize from 'react-textarea-autosize';
import { ChevronDown, MessageCircle, Send, X } from 'lucide-react';
import { reviewId } from '../lib/grammar-studio-api';
import { ApiError } from '../lib/vocabulary-api';
import { assessmentRequest } from '../lib/assessment-api';
import { Button } from './ui/button';

type Comment = {
  id: number;
  name: string;
  body: string;
  createdAt: string;
  replies: number;
  replyToName?: string | null;
};
type Page = { items: Comment[]; more: boolean };

function Composer({
  paper,
  en,
  parent,
  target = parent,
  repliesLoading = false,
  onPosted,
  onCancel,
}: {
  paper: number;
  en: boolean;
  parent?: Comment;
  target?: Comment;
  repliesLoading?: boolean;
  onPosted: (comment: Comment) => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState('');
  const pending = useRef(false);
  const requestId = useRef('');
  const input = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const inputId = useId();
  const t = (vi: string, english: string) => (en ? english : vi);

  useEffect(() => {
    if (!parent) return;
    const frame = requestAnimationFrame(() => {
      input.current?.focus({ preventScroll: true });
      form.current?.scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [target, repliesLoading]);

  async function post() {
    if (pending.current || !draft.trim()) return;
    pending.current = true;
    setSending(true);
    setFailed('');
    try {
      requestId.current ||= reviewId();
      const saved = await assessmentRequest<Comment>(
        '/api/exams/sample/' + paper + '/comments',
        new AbortController().signal,
        'POST',
        {
          requestId: requestId.current,
          body: draft.trim(),
          parentId: parent?.id,
          replyToId: target && target.id !== parent?.id ? target.id : undefined,
        }
      );
      setDraft('');
      requestId.current = '';
      onPosted(saved);
    } catch (error) {
      setFailed(
        error instanceof ApiError && error.status === 422
          ? t(
              'Hãy bỏ nội dung quảng cáo, spam hoặc lời xúc phạm rồi gửi lại.',
              'Remove ads, spam or insults and try again.'
            )
          : t('Chưa gửi được. Bấm gửi để thử lại.', 'Could not send. Press send to retry.')
      );
    } finally {
      pending.current = false;
      setSending(false);
    }
  }

  const action = parent ? t('Gửi trả lời', 'Send reply') : t('Gửi bình luận', 'Post comment');
  return (
    <form
      ref={form}
      className="grid min-w-0 scroll-mt-24 gap-1.5"
      onSubmit={event => {
        event.preventDefault();
        void post();
      }}
    >
      {parent && (
        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            {t('Trả lời ', 'Reply to ')}
            <strong className="font-medium text-link">{target?.name}</strong>
          </span>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('Hủy trả lời', 'Cancel reply')}
            className="grid size-6 cursor-pointer place-items-center rounded hover:bg-surface-muted"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="flex items-end gap-1 rounded-xl border border-edge/25 bg-surface-muted/30 p-1 transition-colors focus-within:border-link/65 focus-within:bg-surface">
        <label htmlFor={inputId} className="sr-only">
          {parent
            ? t('Trả lời ', 'Reply to ') + target?.name
            : t('Bình luận của bạn', 'Your comment')}
        </label>
        <TextareaAutosize
          ref={input}
          id={inputId}
          minRows={1}
          maxRows={5}
          maxLength={2000}
          value={draft}
          readOnly={sending}
          onChange={event => {
            setDraft(event.target.value);
            requestId.current = '';
            setFailed('');
          }}
          placeholder={
            parent
              ? t('Viết câu trả lời…', 'Write a reply…')
              : t('Bạn muốn hỏi gì về đề này?', 'What would you like to ask about this test?')
          }
          className="min-h-9 min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-2 text-ui leading-5 text-ink outline-none focus-visible:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label={action}
          className="inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-0 bg-link px-3 text-caption font-semibold text-surface transition-colors hover:bg-link/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link disabled:cursor-default disabled:bg-transparent disabled:text-ink-muted/50"
        >
          <Send size={15} aria-hidden="true" />
          <span className="hidden sm:inline">
            {sending ? t('Đang gửi…', 'Sending…') : t('Gửi', 'Send')}
          </span>
        </button>
      </div>
      {draft.length > 1800 && (
        <span className="text-right text-xs tabular-nums text-ink-muted">{draft.length}/2000</span>
      )}
      {draft.trim() && (
        <p className="m-0 text-caption text-ink-muted">
          {t(
            'Google AI có thể kiểm tra bình luận khi bạn gửi. Tránh chia sẻ thông tin cá nhân.',
            'Google AI may review submitted comments. Avoid sharing personal information.'
          )}
        </p>
      )}
      {failed && (
        <p role="alert" className="m-0 text-caption text-ink-muted">
          {failed}
        </p>
      )}
    </form>
  );
}

function Thread({
  paper,
  en,
  parent,
  root,
  compose = false,
  onCancel,
  onReply,
  depth = 0,
}: {
  paper: number;
  en: boolean;
  parent?: Comment;
  root?: Comment;
  compose?: boolean;
  onCancel?: () => void;
  onReply?: () => void;
  depth?: number;
}) {
  const url = '/api/exams/sample/' + paper + '/comments';
  const [items, setItems] = useState<Comment[]>([]);
  const [more, setMore] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [nextCursor, setNextCursor] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [expanded, setExpanded] = useState<number[]>([]);
  const [replyTarget, setReplyTarget] = useState<number | null>(null);
  const parentId = parent?.id;
  const t = (vi: string, english: string) => (en ? english : vi);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (parentId) params.set('parentId', String(parentId));
    if (cursor) params.set(parentId ? 'after' : 'before', String(cursor));
    setLoading(true);
    setLoadError(false);
    assessmentRequest<Page>(url + '?' + params, controller.signal)
      .then(page => {
        if (controller.signal.aborted) return;
        setItems(prev =>
          [
            ...prev,
            ...page.items.filter(item => !prev.some(existing => existing.id === item.id)),
          ].sort((a, b) => (parentId ? a.id - b.id : b.id - a.id))
        );
        setNextCursor(page.items.at(-1)?.id ?? 0);
        setMore(page.more);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [url, parentId, cursor]);

  function posted(comment: Comment) {
    setItems(prev => {
      const rest = prev.filter(item => item.id !== comment.id);
      return parent ? [...rest, comment].sort((a, b) => a.id - b.id) : [comment, ...rest];
    });
    onReply?.();
    onCancel?.();
  }

  return (
    <div className="grid min-w-0 gap-2">
      {!parent && <Composer paper={paper} en={en} onPosted={posted} />}
      <ol className={'m-0 grid list-none p-0 ' + (parent ? 'gap-3' : 'divide-y divide-line')}>
        {items.map(item => {
          const open = expanded.includes(item.id);
          const initials = item.name
            .trim()
            .split(/\s+/)
            .slice(-2)
            .map(word => word[0])
            .join('');
          return (
            <li key={item.id} className={parent ? '' : 'py-3 first:pt-4'}>
              <div className={'flex items-start ' + (parent ? 'gap-2' : 'gap-3')}>
                <span
                  aria-hidden="true"
                  className={
                    'grid shrink-0 place-items-center rounded-full bg-link/8 text-xs font-semibold text-link ' +
                    (parent ? 'size-6' : 'size-8')
                  }
                >
                  {initials}
                </span>
                <div className="grid min-w-0 flex-1 gap-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <strong className="text-ui font-semibold [overflow-wrap:anywhere]">
                      {item.name}
                    </strong>
                    <time dateTime={item.createdAt} className="text-xs text-ink-muted">
                      {new Date(item.createdAt).toLocaleString(en ? 'en-GB' : 'vi-VN', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </time>
                  </div>
                  <p className="m-0 whitespace-pre-wrap text-ui leading-relaxed [overflow-wrap:anywhere]">
                    {item.body}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
                    <button
                      type="button"
                      className="cursor-pointer rounded py-0.5 font-semibold text-ink-muted hover:text-link"
                      onClick={() => {
                        setExpanded(prev => (prev.includes(item.id) ? prev : [...prev, item.id]));
                        setReplyTarget(item.id);
                      }}
                    >
                      {t('Trả lời', 'Reply')}
                    </button>
                    {item.replies > 0 && (
                      <button
                        type="button"
                        aria-expanded={open}
                        className="inline-flex cursor-pointer items-center gap-1 rounded py-0.5 font-semibold text-link"
                        onClick={() => {
                          setExpanded(prev =>
                            open ? prev.filter(id => id !== item.id) : [...prev, item.id]
                          );
                          if (open) setReplyTarget(null);
                        }}
                      >
                        <ChevronDown size={13} className={open ? 'rotate-180' : ''} />
                        {item.replies} {t('trả lời', 'replies')}
                      </button>
                    )}
                  </div>
                  {open && (
                    <div
                      className="mt-1 border-l border-link/20 pl-2 sm:pl-3"
                      style={depth > 1 ? { marginLeft: -16 } : undefined}
                    >
                      <Thread
                        paper={paper}
                        en={en}
                        parent={item}
                        root={root ?? item}
                        depth={depth + 1}
                        compose={replyTarget === item.id}
                        onCancel={() => setReplyTarget(null)}
                        onReply={() =>
                          setItems(prev =>
                            prev.map(c => (c.id === item.id ? { ...c, replies: c.replies + 1 } : c))
                          )
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {parent && compose && (
        <Composer
          paper={paper}
          en={en}
          parent={root ?? parent}
          target={parent}
          repliesLoading={loading}
          onPosted={posted}
          onCancel={onCancel}
        />
      )}
      {loading && !more && (
        <p role="status" className="m-0 text-caption text-ink-muted">
          {t('Đang tải…', 'Loading…')}
        </p>
      )}
      {!loading && !loadError && !items.length && !parent && (
        <p className="m-0 py-2 text-caption text-ink-muted">
          {t('Chưa có bình luận cho đề này.', 'No comments on this test yet.')}
        </p>
      )}
      {more && !loadError && (
        <Button
          size="sm"
          variant="secondary"
          className="w-full"
          busy={loading}
          disabled={loading}
          onClick={() => setCursor(nextCursor)}
        >
          {loading ? t('Đang tải…', 'Loading…') : t('Xem thêm', 'Show more')}
        </Button>
      )}
    </div>
  );
}

export function ExamDiscussion({ paper, en }: { paper: number; en: boolean }) {
  return (
    <section className="grid w-full min-w-0 gap-3 rounded-xl border border-edge/25 bg-surface p-4 sm:p-5">
      <h2 className="m-0 flex items-center gap-2 text-base font-bold">
        <MessageCircle size={18} className="text-link" />
        {en ? 'Test discussion' : 'Thảo luận về đề thi'}
      </h2>
      <Thread key={paper} paper={paper} en={en} />
    </section>
  );
}
