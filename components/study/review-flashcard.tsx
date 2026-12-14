import type { Ref } from 'react';
import type { Word } from '../../lib/content';
import { formatPartOfSpeech } from '../../lib/vocabulary';
import { cx } from '../../lib/ui-variants';

export function ReviewFlashcard({ word, revealed, onFlip, disabled, ref }: {
  word: Word; revealed: boolean; onFlip: () => void; disabled: boolean; ref?: Ref<HTMLButtonElement>;
}) {
  const face = 'absolute inset-0 backface-hidden overflow-y-auto px-5 py-6 sm:px-8';
  return <button ref={ref} type="button" data-dict-ignore={!revealed?'':undefined} data-review-flashcard aria-pressed={revealed} aria-keyshortcuts="Space" disabled={disabled} onClick={onFlip}
    className="perspective-card relative block h-[25rem] w-full rounded-card border-0 bg-transparent p-0 text-center font-inherit text-ink outline-link sm:h-[26rem] disabled:cursor-wait">
    <span className={cx('preserve-3d relative block h-full w-full', revealed ? 'rotate-x-180' : 'rotate-x-0')}>
      <span aria-hidden={revealed} className={cx(face, 'rotate-x-0 bg-[color-mix(in_srgb,var(--app-surface-muted)_82%,var(--app-surface))] dark:bg-[color-mix(in_srgb,var(--app-surface-muted)_85%,var(--app-paper))]')}>
        <span className="flex min-h-full items-center justify-center">
          <span className={cx('flex w-full max-w-[38rem] flex-col items-center justify-center gap-4 text-center', word.imageUrl && 'sm:flex-row sm:gap-8 sm:text-left')}>
            {word.imageUrl && <span className="flashcard-photo-frame mt-2 w-[9.5rem] max-w-full shrink-0 sm:mt-1 sm:w-[11.5rem] md:w-[12.25rem]">
              <span className="flashcard-photo-mat isolate aspect-square w-full">
                <img src={word.imageUrl} alt="" className="flashcard-illustration h-full w-full object-cover" onError={event => { const frame = event.currentTarget.closest('.flashcard-photo-frame'); if (frame instanceof HTMLElement) frame.hidden = true; }} />
              </span>
            </span>}
            <span className={cx('flex min-w-0 flex-col items-center justify-center gap-2', word.imageUrl && 'sm:items-start')}>
              <strong lang="en" className="max-w-full text-word leading-tight [overflow-wrap:anywhere]">{word.term}</strong>
              {(word.ipa || word.part) && <span className={cx('flex flex-wrap items-center justify-center gap-2.5', word.imageUrl && 'sm:justify-start')}>
                {word.ipa && <span className="text-learning text-ink-muted">{word.ipa}</span>}
                {word.part && <span className="rounded-control border border-edge/50 bg-surface/75 px-2.5 py-0.5 text-ui font-semibold text-ink">{formatPartOfSpeech(word.part)}</span>}
              </span>}
            </span>
          </span>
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
