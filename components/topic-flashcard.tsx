import Image from 'next/image';
import { RotateCcw } from 'lucide-react';
import type { Word } from '../lib/content';
import { wordImage } from '../lib/vocabulary-api';
import { cx } from '../lib/ui-variants';
import { fillPrompt } from '../lib/vocabulary';
import { Badge } from './ui/badge';

type Props = {
  word: Word;
  cover: string;
  example: boolean;
  revealed: boolean;
  onFlip: () => void;
  part: string;
  flipLabel: string;
};

const faceBaseClass =
  '[grid-area:1/1] backface-hidden flex flex-col items-center justify-center gap-2 px-[clamp(1rem,3vw,2rem)] pt-0.5 pb-1.5';

export function TopicFlashcard({ word, cover, example, revealed, onFlip, part, flipLabel }: Props) {
  const sentence = example && Boolean(word.example);
  return (
    <button
      type="button"
      data-study-flashcard
      aria-keyshortcuts="Space Enter"
      className="perspective-card flex w-full flex-1 flex-col border-0 bg-transparent p-0 font-inherit text-inherit focus:outline-none focus-visible:outline-none"
      aria-pressed={revealed}
      onClick={onFlip}
    >
      <span className={cx('preserve-3d grid flex-1', revealed ? 'rotate-x-180' : 'rotate-x-0')}>
        <span
          className={cx(
            faceBaseClass,
            'rotate-x-0 bg-[color-mix(in_srgb,var(--app-surface-muted)_75%,var(--app-surface))]',
          )}
          aria-hidden={revealed}
        >
          {sentence ? (
            <>
              <strong className="max-w-[60ch] text-prompt" lang="en">
                {fillPrompt(word) ?? word.example}
              </strong>
              {word.translation && (
                <span className="max-w-[60ch] text-learning text-ink-muted" lang="vi">
                  {word.translation}
                </span>
              )}
            </>
          ) : (
            <>
              <span className="flashcard-photo-frame mt-1 mb-2 w-[11.5rem] max-w-full shrink-0 @[35rem]:w-[13rem]">
                <span className="flashcard-photo-mat aspect-square w-full">
                  <Image
                    src={wordImage(word, cover)}
                    alt=""
                    width={512}
                    height={512}
                    unoptimized
                    className="flashcard-illustration h-full w-full object-cover"
                  />
                </span>
              </span>
              <strong className="text-word leading-[1.08]" lang="en">
                {word.term}
              </strong>
              {word.ipa && <span className="text-learning text-ink-muted">{word.ipa}</span>}
              <Badge tone="outline" size="md" className="min-w-[2.2rem] px-3 py-0.5 text-[1rem]">
                {part}
              </Badge>
            </>
          )}
        </span>
        <span
          className={cx(
            faceBaseClass,
            'rotate-x-180 bg-[color-mix(in_srgb,hsl(var(--accent))_30%,var(--app-surface))]',
          )}
          aria-hidden={!revealed}
        >
          <strong className="max-w-[60ch] text-[clamp(1.85rem,3.3vw,2.5rem)] leading-[1.22]" lang={sentence ? 'en' : 'vi'}>
            {sentence ? word.example : word.meaning}
          </strong>
          {!sentence && (
            <Badge tone="outline" size="md" className="min-w-[2.2rem] px-3 py-0.5 text-[1rem]">
              {part}
            </Badge>
          )}
          {word.example && (
            <span className="mt-1 grid max-w-[60ch] gap-[0.4rem] border-t border-line pt-[0.7rem]">
              {!sentence && (
                <span className="text-prompt" lang="en">
                  {word.example}
                </span>
              )}
              {word.translation && (
                <span className="text-learning text-ink-muted" lang="vi">
                  {word.translation}
                </span>
              )}
            </span>
          )}
        </span>
      </span>
      <span className="flex items-center justify-center gap-[0.4rem] py-1 text-ui leading-[1.4] text-ink-muted">
        <RotateCcw size={16} aria-hidden="true" />
        {flipLabel}
      </span>
    </button>
  );
}
