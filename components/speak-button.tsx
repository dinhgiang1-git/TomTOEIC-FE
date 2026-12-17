'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { selectVoice, type VoicePreference } from '../lib/preferences';
import type { WordAudio } from '../lib/content';
import { isStudyTextInput, studyOverlayOpen } from '../lib/study-keyboard';
import { Button } from './ui/button';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';

let playingAudio: HTMLAudioElement | null = null;
let activeSpeaker: string | null = null;
let pendingSpeaker: string | null = null;
const speakerListeners = new Set<() => void>();
function setActiveSpeaker(id: string | null) {
  activeSpeaker = id;
  speakerListeners.forEach(listener => listener());
}
function subscribeSpeaker(listener: () => void) {
  speakerListeners.add(listener);
  return () => {
    speakerListeners.delete(listener);
  };
}

export function stopPronunciation() {
  pendingSpeaker = null;
  setActiveSpeaker(null);
  playingAudio?.pause();
  playingAudio = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}
export function playPronunciation(
  text: string,
  voice: VoicePreference,
  audio?: WordAudio[],
  kind = 'WORD',
  slow = false,
  rate?: number
) {
  pendingSpeaker = null;
  setActiveSpeaker(null);
  playingAudio?.pause();
  playingAudio = null;
  const resolvedRate = rate ?? (slow ? 0.75 : 1);
  const tracks = audio?.filter(item => item.kind === kind && /^https?:\/\//.test(item.url)) ?? [];
  const track =
    tracks.find(item => item.gender.toLowerCase() === voice) ??
    tracks.find(item => item.gender === 'UNKNOWN') ??
    tracks[0];
  if (!track) {
    speakUtterance(text, voice, { slow, rate });
    return null;
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const player = new Audio(track.url);
  playingAudio = player;
  player.playbackRate = resolvedRate;
  void player.play().catch(() => {
    if (playingAudio === player) speakUtterance(text, voice, { slow, rate });
  });
  return player;
}

// Unlike manual playback, autoplay must wait for actual completion before starting its timer.
export function playPronunciationToEnd(
  text: string,
  voice: VoicePreference,
  audio: WordAudio[] | undefined,
  kind: 'WORD' | 'EXAMPLE',
  signal: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    stopPronunciation();
    let player: HTMLAudioElement | null = null;
    let utterance: SpeechSynthesisUtterance | null = null;
    let settled = false;
    let fallbackStarted = false;
    const timeout = window.setTimeout(() => finish(new Error('Playback timed out')), 45000);
    function finish(error?: Error) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      if (player) {
        player.onended = null;
        player.onerror = null;
        player.pause();
        if (playingAudio === player) playingAudio = null;
      }
      if (utterance) {
        utterance.onend = null;
        utterance.onerror = null;
        if (error) window.speechSynthesis.cancel();
      }
      if (error) reject(error);
      else resolve();
    }
    function abort() {
      finish(new DOMException('Aborted', 'AbortError'));
    }
    signal.addEventListener('abort', abort, { once: true });
    function fallback() {
      if (settled || fallbackStarted) return;
      fallbackStarted = true;
      if (player) {
        player.onended = null;
        player.onerror = null;
        player.pause();
      }
      utterance = speakUtterance(text, voice, {
        onEnd: () => finish(),
        onError: () => finish(new Error('Speech failed')),
      });
      if (!utterance) finish(new Error('Speech unavailable'));
    }
    const tracks = audio?.filter(item => item.kind === kind && /^https?:\/\//.test(item.url)) ?? [];
    const track =
      tracks.find(item => item.gender.toLowerCase() === voice) ??
      tracks.find(item => item.gender === 'UNKNOWN') ??
      tracks[0];
    if (!track) {
      fallback();
      return;
    }
    player = new Audio(track.url);
    playingAudio = player;
    player.onended = () => finish();
    player.onerror = fallback;
    void player.play().catch(fallback);
  });
}

export function speakUtterance(
  text: string,
  voicePreference: VoicePreference,
  options?: {
    dialect?: 'en-US' | 'en-GB';
    slow?: boolean;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (event: SpeechSynthesisErrorEvent) => void;
  }
): SpeechSynthesisUtterance | null {
  pendingSpeaker = null;
  setActiveSpeaker(null);
  playingAudio?.pause();
  playingAudio = null;
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    !('SpeechSynthesisUtterance' in window)
  ) {
    return null;
  }
  const dialect = options?.dialect ?? 'en-US';
  const slow = options?.slow ?? false;
  const speech = window.speechSynthesis;
  speech.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = dialect;
  const voice = selectVoice(speech.getVoices(), dialect, voicePreference);
  if (voice) utterance.voice = voice;
  utterance.rate =
    options?.rate !== undefined ? (options.rate === 1 ? 0.92 : options.rate) : slow ? 0.72 : 0.92;
  if (options?.onStart) utterance.onstart = options.onStart;
  if (options?.onEnd) utterance.onend = options.onEnd;
  if (options?.onError) utterance.onerror = options.onError;
  speech.speak(utterance);
  return utterance;
}

export function SpeakButton({
  text,
  dialect = 'en-US',
  slow = false,
  rate,
  voice: voiceOverride,
  label,
  shortcut = false,
  shortcutKey,
  playingLabel,
  iconOnly = false,
  size = 'md',
  buttonClassName,
  audio,
  kind = 'WORD',
  onPlay,
}: {
  shortcut?: boolean;
  shortcutKey?: string;
  playingLabel?: string;
  text: string;
  dialect?: 'en-US' | 'en-GB';
  slow?: boolean;
  rate?: number;
  voice?: VoicePreference;
  label?: string;
  iconOnly?: boolean;
  size?: 'sm' | 'md';
  buttonClassName?: string;
  audio?: WordAudio[];
  kind?: 'WORD' | 'EXAMPLE';
  onPlay?: () => void;
}) {
  const speakerId = useId();
  const currentSpeaker = useSyncExternalStore(
    subscribeSpeaker,
    () => activeSpeaker,
    () => null
  );
  const isPlaying = currentSpeaker === speakerId;
  const reading = useRef<SpeechSynthesisUtterance | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const [error, setError] = useState<'speechUnsupported' | 'speechFailed' | null>(null);
  const { preferences, ui } = usePreferences();
  const voice = voiceOverride ?? preferences.voice;

  useEffect(() => {
    if (!shortcut) return;
    let controlOnly = false;
    function down(event: KeyboardEvent) {
      if (
        shortcutKey &&
        event.key.toLowerCase() === shortcutKey.toLowerCase() &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isStudyTextInput(event.target) &&
        !studyOverlayOpen()
      ) {
        event.preventDefault();
        controlOnly = false;
        speak(true);
        return;
      }
      if (event.key === 'Control' && !event.repeat) controlOnly = true;
      else controlOnly = false;
    }
    function up(event: KeyboardEvent) {
      if (event.key !== 'Control') return;
      const play = controlOnly;
      controlOnly = false;
      if (play && !studyOverlayOpen()) speak();
    }
    function reset() {
      controlOnly = false;
    }
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
    };
  });

  useEffect(() => {
    setError(null);
    return () => {
      if (activeSpeaker === speakerId || pendingSpeaker === speakerId) stopPronunciation();
      if (player.current) {
        player.current.onplaying = null;
        player.current.onpause = null;
        player.current.onended = null;
        player.current.onerror = null;
        player.current.pause();
      }
      if (playingAudio === player.current) playingAudio = null;
      player.current = null;
      if (reading.current) {
        reading.current.onstart = null;
        reading.current.onend = null;
        reading.current.onerror = null;
      }
      reading.current = null;
    };
  }, [text, dialect, slow, rate, voice, audio, kind, speakerId]);

  function speak(restart = false) {
    if (!restart && (activeSpeaker === speakerId || pendingSpeaker === speakerId)) {
      stopPronunciation();
      return;
    }
    onPlay?.();
    stopPronunciation();
    setError(null);
    function finish() {
      if (pendingSpeaker === speakerId) pendingSpeaker = null;
      if (activeSpeaker === speakerId) setActiveSpeaker(null);
    }
    function fallback() {
      const utterance = speakUtterance(text, voice, {
        dialect,
        slow,
        rate,
        onStart: () => {
          if (reading.current === utterance) {
            pendingSpeaker = null;
            setActiveSpeaker(speakerId);
          }
        },
        onEnd: () => {
          if (reading.current === utterance) {
            reading.current = null;
            finish();
          }
        },
        onError: event => {
          if (reading.current !== utterance) return;
          reading.current = null;
          finish();
          if (event.error !== 'canceled' && event.error !== 'interrupted') setError('speechFailed');
        },
      });
      reading.current = utterance;
      pendingSpeaker = utterance ? speakerId : null;
      if (!utterance) setError('speechUnsupported');
    }
    const tracks =
      audio?.filter(track => track.kind === kind && /^https?:\/\//.test(track.url)) ?? [];
    const track =
      tracks.find(track => track.gender.toLowerCase() === voice) ??
      tracks.find(track => track.gender === 'UNKNOWN') ??
      tracks[0];
    if (!track) {
      fallback();
      return;
    }
    const nextPlayer = new Audio(track.url);
    player.current = nextPlayer;
    playingAudio = nextPlayer;
    nextPlayer.playbackRate = rate ?? (slow ? 0.75 : 1);
    nextPlayer.onplaying = () => {
      if (playingAudio === nextPlayer) setActiveSpeaker(speakerId);
    };
    nextPlayer.onpause = finish;
    nextPlayer.onended = () => {
      finish();
      if (playingAudio === nextPlayer) playingAudio = null;
    };
    function failed() {
      if (playingAudio !== nextPlayer) return;
      nextPlayer.onerror = null;
      playingAudio = null;
      finish();
      fallback();
    }
    nextPlayer.onerror = failed;
    void nextPlayer.play().catch(failed);
  }

  const textLabel = label ?? ui('listen');

  return (
    <div className={cx('relative min-w-0', iconOnly && !error && 'inline-flex')}>
      <Button
        size={size}
        data-playing={isPlaying}
        pressed={isPlaying}
        title={
          isPlaying ? (preferences.language === 'en' ? 'Stop playback' : 'Dừng phát') : textLabel
        }
        onClick={() => speak()}
        aria-label={
          iconOnly
            ? isPlaying
              ? (preferences.language === 'en' ? 'Stop: ' : 'Dừng: ') + textLabel
              : textLabel
            : undefined
        }
        className={cx('pronunciation-button', iconOnly && 'w-11 shrink-0 px-0!', buttonClassName)}
      >
        <span className="tom-speaker pronunciation-glyph" aria-hidden="true" />
        <span className={iconOnly ? 'sr-only' : undefined}>
          {isPlaying && playingLabel ? playingLabel : textLabel}
        </span>
        {shortcutKey && !iconOnly && (
          <span aria-hidden="true" className="ms-1 text-[11px] font-medium opacity-55">
            {shortcutKey.toUpperCase()}
          </span>
        )}
      </Button>
      {error && (
        <p
          className="mt-[0.35rem] rounded-control border border-danger bg-danger/10 px-[0.85rem] py-[0.7rem] text-left text-danger"
          role="status"
        >
          {ui(error)}
        </p>
      )}
    </div>
  );
}
