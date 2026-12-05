import Image from 'next/image';
import { RotateCcw } from 'lucide-react';
import type { Word } from '../lib/content';
import { fillPrompt } from '../lib/vocabulary';

type Props = {
  word: Word;
  cover: string;
  example: boolean;
  revealed: boolean;
  onFlip: () => void;
  part: string;
  flipLabel: string;
};

export function TopicFlashcard({ word, cover, example, revealed, onFlip, part, flipLabel }: Props) {
  const sentence = example && Boolean(word.example);
  return <button type="button" className="topic-flashcard" aria-pressed={revealed} onClick={onFlip}>
    <span className="topic-flashcard-inner" data-revealed={revealed}>
      <span className="topic-flashcard-face topic-flashcard-front" aria-hidden={revealed}>
        {sentence ? <>
          <strong className="topic-flashcard-sentence" lang="en">{fillPrompt(word) ?? word.example}</strong>
          {word.translation && <span className="muted" lang="vi">{word.translation}</span>}
        </> : <>
          <Image src={`/topics/${cover}.webp`} alt="" width={416} height={234} unoptimized />
          <strong className="topic-flashcard-term" lang="en">{word.term}</strong>
          {word.ipa && <span className="ipa">{word.ipa}</span>}
          <span className="topic-part">{part}</span>
        </>}
      </span>
      <span className="topic-flashcard-face topic-flashcard-back" aria-hidden={!revealed}>
        <strong className="topic-flashcard-answer" lang={sentence ? 'en' : 'vi'}>{sentence ? word.example : word.meaning}</strong>
        {!sentence && <span className="topic-part">{part}</span>}
        {word.example && <span className="topic-flashcard-context">
          {!sentence && <span lang="en">{word.example}</span>}
          {word.translation && <span className="muted" lang="vi">{word.translation}</span>}
        </span>}
      </span>
    </span>
    <span className="topic-flashcard-hint"><RotateCcw size={14} aria-hidden="true" />{flipLabel}</span>
  </button>;
}
