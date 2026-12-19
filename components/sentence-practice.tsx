'use client';

import { useRef, useState } from 'react';
import { PenLine } from 'lucide-react';
import { assessmentRequest } from '../lib/assessment-api';
import { ApiError } from '../lib/vocabulary-api';
import { Button } from './ui/button';

export function SentencePractice({ id, term, en }: { id: string; term: string; en: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [sentence, setSentence] = useState('');
  const [pending, setPending] = useState(false);
  const [verdict, setVerdict] = useState('');
  const t = (vi: string, english: string) => (en ? english : vi);
  const messages: Record<string, string> = {
    correct: t(
      'Bạn dùng từ đúng nghĩa trong câu này.',
      'You used the word correctly in this sentence.'
    ),
    incorrect: t(
      'Thử viết lại một câu hoàn chỉnh và kiểm tra nghĩa của từ.',
      'Try a complete sentence and check the meaning of the word.'
    ),
    uncertain: t(
      'AI chưa chắc chắn. Hãy thêm ngữ cảnh.',
      'The result is uncertain. Try adding context.'
    ),
    limit: t('Bạn đã hết lượt AI.', 'You have no AI checks left.'),
    busy: t('AI đang bận. Hãy thử lại sau.', 'AI is busy. Please try again later.'),
    unavailable: t(
      'Chưa thể chấm câu này. Hãy thử lại sau.',
      'Unable to check this sentence. Please try again later.'
    ),
  };

  async function check() {
    if (pending || !sentence.trim() || verdict === 'correct' || verdict === 'incorrect') return;
    setPending(true);
    setVerdict('');
    try {
      const result = await assessmentRequest<{ verdict: string }>(
        '/api/vocabulary/words/' + encodeURIComponent(id) + '/sentence',
        new AbortController().signal,
        'POST',
        { sentence: sentence.trim() }
      );
      setVerdict(result.verdict);
    } catch (error) {
      setVerdict(error instanceof ApiError && error.status === 429 ? 'limit' : 'unavailable');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="inline-flex h-[var(--ctrl-h-sm)] cursor-pointer items-center gap-1.5 rounded-full bg-link/15 px-3 text-caption font-semibold whitespace-nowrap text-link ring-1 ring-link/40 ring-inset transition-[opacity,background-color] duration-200 hover:bg-link/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link motion-reduce:transition-none starting:opacity-0"
        onClick={() => dialog.current?.showModal()}
      >
        <PenLine size={15} strokeWidth={2.4} aria-hidden="true" />
        {t('Đặt câu với AI', 'Practise with AI')}
      </button>
      <dialog
        ref={dialog}
        aria-label={t('Tự đặt câu', 'Write a sentence')}
        onKeyDown={event => event.stopPropagation()}
        className="fixed inset-0 m-auto w-[min(28rem,92vw)] rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-black/40"
      >
        <form
          className="grid gap-3"
          onSubmit={event => {
            event.preventDefault();
            void check();
          }}
        >
          <label className="grid gap-3 font-semibold">
            <span>
              {t('Đặt câu tiếng Anh với', 'Write a sentence using')}{' '}
              <strong className="text-link">{term}</strong>
            </span>
            <textarea
              lang="en"
              required
              maxLength={500}
              rows={3}
              value={sentence}
              disabled={pending}
              className="w-full rounded-lg border border-line bg-transparent p-3 font-normal"
              onChange={event => {
                setSentence(event.target.value);
                setVerdict('');
              }}
            />
          </label>
          <p className="m-0 text-sm text-ink-muted">
            {t(
              'Câu được gửi đến Google. Mỗi lần chấm có kết luận dùng 1 lượt AI.',
              'Sent to Google. Each conclusive check uses one AI credit.'
            )}
          </p>
          <div role="status" className={verdict === 'correct' ? 'text-success' : 'text-ink'}>
            {messages[verdict]}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
              {t('Đóng', 'Close')}
            </Button>
            <Button
              type="submit"
              disabled={pending || !sentence.trim() || ['correct', 'incorrect'].includes(verdict)}
            >
              {pending ? t('Đang chấm…', 'Checking…') : t('Kiểm tra', 'Check')}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
