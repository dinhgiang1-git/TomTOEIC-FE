'use client';

import { CheckCircle2, Flag, Play, Send } from 'lucide-react';
import type { FormEvent, KeyboardEvent, RefObject } from 'react';
import type { ScenarioView, SessionDetail } from '../../lib/workplace-api';
import { TurnHint } from '../turn-hint';
import { Button } from '../ui/button';

type Props = {
  scenario: ScenarioView;
  activeSession: SessionDetail;
  replyText: string;
  sending: boolean;
  aiAvailable: boolean;
  en: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onReplyChange: (value: string) => void;
  onInsertPhrase: (phrase: string) => void;
  onSubmitForm: (event: FormEvent) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onSendAndFinish: () => void;
  onPracticeAgain: () => void;
};

export function ChatComposer({
  scenario,
  activeSession,
  replyText,
  sending,
  aiAvailable,
  en,
  inputRef,
  onReplyChange,
  onInsertPhrase,
  onSubmitForm,
  onKeyDown,
  onSendAndFinish,
  onPracticeAgain,
}: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);

  if (activeSession.status !== 'ACTIVE') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-[var(--app-answer-correct-bg)] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <CheckCircle2
            size={22}
            className="shrink-0 text-[var(--app-answer-correct-ink)]"
            aria-hidden="true"
          />
          <div>
            <p className="m-0 text-sm font-bold text-[var(--app-answer-correct-ink)]">
              {t('Hoàn thành phiên nhập vai!', 'Roleplay session complete!')}
            </p>
            <p className="m-0 text-xs text-ink">
              {t(
                `Điểm trung bình: ${activeSession.avgScore}/100 sau ${activeSession.turnCount} lượt giao tiếp.`,
                `Final average score: ${activeSession.avgScore}/100 across ${activeSession.turnCount} turns.`
              )}
            </p>
          </div>
        </div>
        <Button variant="primary" size="sm" onClick={onPracticeAgain}>
          <Play size={14} aria-hidden="true" />
          {t('Luyện lại tình huống này', 'Practice again')}
        </Button>
      </div>
    );
  }

  return (
    <div className="border-t border-line bg-surface">
      {scenario.keyPhrases.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line/70 bg-surface-muted/35 px-4 py-2 sm:px-5">
          <span className="mr-1 text-[11px] font-semibold text-ink-muted">
            {t('Chèn nhanh:', 'Quick insert:')}
          </span>
          {scenario.keyPhrases.map(phrase => (
            <button
              key={phrase}
              type="button"
              onClick={() => onInsertPhrase(phrase)}
              className="cursor-pointer rounded-full border border-link/25 bg-surface px-2.5 py-0.5 text-[11.5px] font-semibold text-link transition-colors hover:border-link hover:bg-accent/40"
            >
              + {phrase}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={onSubmitForm} className="px-4 py-3 sm:px-5">
        <label htmlFor="tomwork-reply-input" className="sr-only">
          {t('Câu trả lời tiếng Anh của bạn', 'Your English workplace response')}
        </label>
        <div className="overflow-hidden rounded-2xl border-2 border-edge/30 bg-surface-muted/40 transition-colors focus-within:border-action focus-within:bg-surface">
          {aiAvailable && <TurnHint en={en} revision={activeSession.turnCount} />}
          <textarea
            ref={inputRef}
            id="tomwork-reply-input"
            rows={2}
            maxLength={2500}
            value={replyText}
            onChange={e => onReplyChange(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={sending}
            placeholder={t(
              `Nhắn phản hồi tiếng Anh cho ${scenario.rolePartner}…`,
              `Reply in English to ${scenario.rolePartner}…`
            )}
            className="block max-h-36 w-full resize-none border-0 bg-transparent px-3.5 pb-1.5 pt-3 text-[0.94rem] leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1">
            <span className="text-[11px] text-ink-muted">
              <kbd className="rounded border border-line bg-surface px-1 py-0.5 font-mono text-[10px]">
                Enter
              </kbd>{' '}
              {t('gửi · 1 lượt nếu dùng AI', 'send · 1 turn per AI reply')} ·{' '}
              <kbd className="rounded border border-line bg-surface px-1 py-0.5 font-mono text-[10px]">
                Shift+Enter
              </kbd>{' '}
              {t('xuống dòng', 'newline')}
              {replyText.length > 0 && (
                <span className="ml-2 tabular-nums opacity-75">{replyText.length}/2500</span>
              )}
            </span>
            <div className="flex items-center gap-1.5">
              {activeSession.turnCount >= 1 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={sending || !replyText.trim()}
                  onClick={onSendAndFinish}
                >
                  <Flag size={14} aria-hidden="true" />
                  {t('Gửi & Kết thúc', 'Send & Finish')}
                </Button>
              )}
              <Button
                type="submit"
                size="sm"
                variant="primary"
                disabled={sending || !replyText.trim()}
                busy={sending}
              >
                <Send size={14} aria-hidden="true" />
                {sending ? t('Đang gửi…', 'Sending…') : t('Gửi', 'Send')}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
