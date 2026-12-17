'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { StudioCue, StudioWord } from '../../lib/listening-studio';
import { activeWord } from '../../lib/listening-studio';
import { usePlaybackTime, type PlaybackClock } from './playback-clock';

let pronunciations: Record<string, string> = {};
let loadPromise: Promise<Record<string, string>> | null = null;
const ipaListeners = new Set<() => void>();

function notifyIpaListeners() {
  for (const listener of ipaListeners) listener();
}

export function loadIpaDictionary(): Promise<Record<string, string>> {
  if (loadPromise) return loadPromise;
  loadPromise = import('../../lib/listening-ipa-us.json')
    .then(mod => {
      const data = mod as {
        default?: { entries?: Record<string, string> };
        entries?: Record<string, string>;
      };
      pronunciations = data.default?.entries ?? data.entries ?? {};
      notifyIpaListeners();
      return pronunciations;
    })
    .catch(() => {
      loadPromise = null;
      return pronunciations;
    });
  return loadPromise;
}

export function subscribeIpaDictionary(listener: () => void) {
  ipaListeners.add(listener);
  return () => {
    ipaListeners.delete(listener);
  };
}

export function getLoadedIpaDictionary() {
  return pronunciations;
}

function useIpaDictionary(enabled: boolean) {
  const dict = useSyncExternalStore(
    subscribeIpaDictionary,
    getLoadedIpaDictionary,
    getLoadedIpaDictionary
  );
  useEffect(() => {
    if (enabled) void loadIpaDictionary();
  }, [enabled]);
  return dict;
}

function wordIpa(word: StudioWord, dict: Record<string, string>) {
  if (word.ipa?.trim()) return word.ipa.trim();
  const key = word.text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/^[^a-z]+|[^a-z]+$/g, '');
  return Object.hasOwn(dict, key) ? dict[key] : '';
}

function primaryIpa(raw?: string): string {
  if (!raw) return '';
  return raw
    .split(' · ')[0]
    .trim()
    .replace(/^\/|\/$/g, '');
}

export function WordLine({
  cue,
  ipa,
  time,
  onWord,
  dictionary,
}: {
  cue: StudioCue;
  ipa: boolean;
  time?: number;
  onWord: (w: StudioWord) => void;
  dictionary?: Record<string, string>;
}) {
  const dict = dictionary ?? pronunciations;
  const words: StudioWord[] = cue.words.length
    ? cue.words
    : cue.textEn
        .split(/\s+/)
        .filter(Boolean)
        .map(text => ({ text }));
  const active =
    time === undefined ? -1 : activeWord(words, time, cue.startMs ?? 0, cue.endMs ?? 0);
  return (
    <div className="studio-words" lang="en">
      {words.map((w, i) => {
        const pronunciation = ipa ? wordIpa(w, dict) : undefined;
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

export function ClockedWordLine({
  cue,
  ipa,
  clock,
  time,
  onWord,
}: {
  cue: StudioCue;
  ipa: boolean;
  clock?: PlaybackClock;
  time?: number;
  onWord: (w: StudioWord) => void;
}) {
  const currentTime = usePlaybackTime(clock, time);
  const dict = useIpaDictionary(ipa);
  return (
    <WordLine
      cue={cue}
      ipa={ipa}
      time={clock ? currentTime : time}
      dictionary={dict}
      onWord={onWord}
    />
  );
}

export function ActiveCueStage({
  cue,
  ipa,
  translation,
  time,
  clock,
  onWord,
  en,
}: {
  cue?: StudioCue;
  ipa: boolean;
  translation: boolean;
  time?: number;
  clock?: PlaybackClock;
  onWord: (w: StudioWord) => void;
  pause: () => void;
  en: boolean;
}) {
  return (
    <section className="studio-active" aria-label={en ? 'Speak along' : 'Luyện nói theo'}>
      {cue ? (
        <>
          <ClockedWordLine cue={cue} ipa={ipa} clock={clock} time={time} onWord={onWord} />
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
