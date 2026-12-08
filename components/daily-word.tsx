'use client';

import { useEffect, useState } from 'react';
import type { Word } from '../lib/content';
import { formatPartOfSpeech } from '../lib/vocabulary';
import { SpeakButton } from './speak-button';
import { Card } from './ui/card';

export function DailyWord({ words }: { words: Word[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const now = new Date();
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
    setIndex(((day % words.length) + words.length) % words.length);
  }, [words.length]);
  const word = words[index];

  return (
    <Card as="section" padding="lg" className="grid gap-[0.85rem]">
      <h2 className="m-0 font-ui text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]" lang="en">
        {word.term}
      </h2>
      <p className="m-0">
        {word.ipa} · {formatPartOfSpeech(word.part)}
      </p>
      <p className="m-0">
        <strong>{word.meaning}</strong>
      </p>
      <p className="m-0" lang="en">
        {word.example}
      </p>
      <p className="m-0 text-ink-muted">{word.translation}</p>
      <div className="justify-self-start">
        <SpeakButton text={word.term} />
      </div>
    </Card>
  );
}
