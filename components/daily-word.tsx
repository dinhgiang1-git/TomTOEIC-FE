'use client';

import { useEffect, useState } from 'react';
import type { Word } from '../lib/content';
import { SpeakButton } from './speak-button';

export function DailyWord({ words }: { words: Word[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const now = new Date();
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
    setIndex(((day % words.length) + words.length) % words.length);
  }, [words.length]);
  const word = words[index];

  return <section className="study-panel study-stack">
    <h2 lang="en">{word.term}</h2>
    <p>{word.ipa} · {word.part}</p>
    <p><strong>{word.meaning}</strong></p>
    <p lang="en">{word.example}</p>
    <p className="muted">{word.translation}</p>
    <SpeakButton text={word.term} />
  </section>;
}
