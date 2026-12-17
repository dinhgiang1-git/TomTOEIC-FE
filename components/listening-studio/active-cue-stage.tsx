'use client';
import type { StudioCue, StudioWord } from '../../lib/listening-studio';
import { activeWord } from '../../lib/listening-studio';

import dictionary from '../../lib/listening-ipa-us.json';

const pronunciations: Record<string, string> = dictionary.entries;

function wordIpa(word: StudioWord) {
  if (word.ipa?.trim()) return word.ipa.trim();
  const key = word.text.normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'").replace(/^[^a-z]+|[^a-z]+$/g, '');
  return Object.hasOwn(pronunciations, key) ? pronunciations[key] : '';
}

function primaryIpa(raw?: string): string {
  if (!raw) return '';
  return raw.split(' · ')[0].trim().replace(/^\/|\/$/g, '');
}

export function WordLine({
  cue,
  ipa,
  time,
  onWord,
}: {
  cue: StudioCue;
  ipa: boolean;
  time?: number;
  onWord: (w: StudioWord) => void;
}) {
  const words: StudioWord[] = cue.words.length
    ? cue.words
    : cue.textEn.split(/\s+/).filter(Boolean).map(text => ({ text }));
  const active = time === undefined ? -1 : activeWord(words, time, cue.startMs ?? 0, cue.endMs ?? 0);
  return (
    <div className="studio-words" lang="en">
      {words.map((w, i) => {
        const pronunciation = ipa ? wordIpa(w) : undefined;
        const displayIpa = primaryIpa(pronunciation);
        return (
          <button
            type="button"
            key={i}
            title={displayIpa ? `${w.text} · /${displayIpa}/` : w.text}
            className={'studio-word ' + (i === active ? 'is-speaking' : '')}
            onClick={() => onWord(pronunciation ? { ...w, ipa: pronunciation } : w)}
          >
            {ipa && <small aria-hidden={!displayIpa || undefined}>{displayIpa || ' '}</small>}
            <span>{w.text}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ActiveCueStage({
  cue,
  ipa,
  translation,
  time,
  onWord,
  en,
}: {
  cue?: StudioCue;
  ipa: boolean;
  translation: boolean;
  time: number;
  onWord: (w: StudioWord) => void;
  pause: () => void;
  en: boolean;
}) {
  return (
    <section className="studio-active" aria-label={en ? 'Speak along' : 'Luyện nói theo'}>
      {cue ? (
        <>
          <WordLine cue={cue} ipa={ipa} time={time} onWord={onWord} />
          {translation && cue.textVi && (
            <p className="studio-translation" lang="vi">
              {cue.textVi}
            </p>
          )}
        </>
      ) : (
        <p className="studio-active-empty">
          {en
            ? 'Transcript not available for this lesson yet. You can still use the player.'
            : 'Bài này chưa có bản chép khả dụng. Bạn vẫn có thể nghe bằng trình phát.'}
        </p>
      )}
    </section>
  );
}
