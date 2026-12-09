import type { Ref } from 'react';
import type { Word } from '../../lib/content';
import { formatPartOfSpeech } from '../../lib/vocabulary';
import { cx } from '../../lib/ui-variants';

export function ReviewFlashcard({ word, revealed, onFlip, disabled, en, ref }: {
  word: Word; revealed: boolean; onFlip: () => void; disabled: boolean; en: boolean; ref?: Ref<HTMLButtonElement>;
}) {
  const face = 'absolute inset-0 backface-hidden overflow-y-auto px-5 py-6 sm:px-8';
  return <button ref={ref} type="button" data-review-flashcard aria-pressed={revealed} aria-keyshortcuts="Space" disabled={disabled} onClick={onFlip}
    className="perspective-card relative block h-[25rem] w-full rounded-card border-0 bg-transparent p-0 text-center font-inherit text-ink outline-link sm:h-[26rem] disabled:cursor-wait">
    <span className={cx('preserve-3d relative block h-full w-full', revealed ? 'rotate-x-180' : 'rotate-x-0')}>
      <span aria-hidden={revealed} className={cx(face, 'rotate-x-0 bg-[color-mix(in_srgb,var(--app-surface-muted)_75%,var(--app-surface))]')}>
        <span className="flex min-h-full flex-col items-center justify-center gap-3">
          {word.imageUrl && <span className="flashcard-photo-frame h-44 w-44 max-w-full shrink-0 sm:h-48 sm:w-48">
            <span className="flashcard-photo-mat isolate h-full w-full">
              <img src={word.imageUrl} alt="" className="flashcard-illustration h-full w-full object-contain" onError={event => { event.currentTarget.hidden = true; }} />
            </span>
          </span>}
          <strong lang="en" className="max-w-full text-word leading-tight [overflow-wrap:anywhere]">{word.term}</strong>
          {word.ipa && <span className="text-learning text-ink-muted">{word.ipa}</span>}
          {word.part && <span className="rounded-control border border-line px-2 py-0.5 text-ui text-ink-muted">{formatPartOfSpeech(word.part)}</span>}
        </span>
      </span>
      <span aria-hidden={!revealed} className={cx(face, 'rotate-x-180 bg-[color-mix(in_srgb,hsl(var(--accent))_30%,var(--app-surface))]')}>
        <span className="flex min-h-full flex-col items-center justify-center gap-4">
          <strong lang="vi" className="max-w-prose text-prompt [overflow-wrap:anywhere]">{word.meaning}</strong>
          {word.example && <span className="grid max-w-prose gap-2 border-t border-line pt-4"><span lang="en" className="text-learning">{word.example}</span>{word.translation && <span lang="vi" className="text-ui text-ink-muted">{word.translation}</span>}</span>}
        </span>
      </span>
    </span>
  </button>;
}
