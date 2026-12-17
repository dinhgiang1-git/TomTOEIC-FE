'use client';
import { Headphones, Pause, Play, Repeat2, RotateCcw } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import type { ListeningSegment } from '../../lib/listening-api';
import { sentenceAudioUrl } from '../../lib/listening-studio';
import { usePreferences } from '../preferences-provider';
import { Button } from '../ui/button';

const time = (value: number) =>
  Number.isFinite(value)
    ? `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`
    : '0:00';
export function ListeningAudio({
  segment,
  audioRef,
  en,
}: {
  segment: ListeningSegment;
  audioRef: RefObject<HTMLAudioElement | null>;
  en: boolean;
}) {
  const { preferences } = usePreferences();
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');
  const source = sentenceAudioUrl(segment, preferences.voice);
  useEffect(() => {
    const audio = audioRef.current;
    setPlaying(false);
    setPosition(0);
    setDuration(0);
    setError('');
    if (audio) audio.playbackRate = speed;
    return () => audio?.pause();
    // Voice changes reset playback; speed changes are handled without resetting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, audioRef]);
  async function play(restart = false) {
    const audio = audioRef.current;
    if (!audio || !source) return;
    setError('');
    if (restart) audio.currentTime = 0;
    if (!restart && !audio.paused) {
      audio.pause();
      return;
    }
    try {
      audio.playbackRate = speed;
      await audio.play();
    } catch {
      setError(
        en
          ? 'Audio could not play. Check the connection and try again.'
          : 'Chưa phát được audio. Hãy kiểm tra kết nối và thử lại.'
      );
    }
  }
  return (
    <div className="listening-audio-panel flex h-full min-w-0 flex-col rounded-card border border-line bg-accent/35 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-ink-muted">
        <span className="inline-flex items-center gap-2">
          <span className="tom-speaker tom-speaker-small" aria-hidden="true" />
          {en ? 'Sentence audio' : 'Audio từng câu'}
        </span>
        <span>{en ? 'Listen at your own pace' : 'Nghe theo nhịp của bạn'}</span>
      </div>
      <div
        className="flex min-h-28 flex-1 items-center justify-center py-5 sm:min-h-40 sm:py-6"
        aria-hidden="true"
      >
        <div className={`listening-disc ${playing ? 'is-playing' : ''}`}>
          <Headphones size={48} strokeWidth={1.5} />
        </div>
      </div>
      <audio
        ref={audioRef}
        src={source}
        preload="none"
        loop={loop}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={event => {
          setDuration(
            Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0
          );
          event.currentTarget.playbackRate = speed;
        }}
        onTimeUpdate={event => setPosition(event.currentTarget.currentTime)}
        onError={() => {
          setPlaying(false);
          setError(
            en ? 'This audio is temporarily unavailable.' : 'Audio này tạm thời chưa phát được.'
          );
        }}
      />
      <div className="grid gap-2">
        <input
          type="range"
          min={0}
          max={duration || 1}
          step="0.05"
          value={Math.min(position, duration || 1)}
          disabled={!duration}
          aria-label={en ? 'Audio position' : 'Vị trí phát audio'}
          onChange={event => {
            if (audioRef.current) audioRef.current.currentTime = Number(event.target.value);
            setPosition(Number(event.target.value));
          }}
          className="w-full accent-[var(--app-action)]"
        />
        <div className="flex justify-between text-xs tabular-nums text-ink-muted">
          <span>{time(position)}</span>
          <span>{duration ? time(duration) : '—:—'}</span>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-center gap-3">
        <Button
          size="sm"
          onClick={() => void play(true)}
          disabled={!source}
          aria-label={en ? 'Replay sentence' : 'Nghe lại câu'}
          title={en ? 'Replay sentence' : 'Nghe lại câu'}
        >
          <RotateCcw size={18} />
        </Button>
        <Button
          variant="primary"
          className="min-w-32"
          onClick={() => void play()}
          disabled={!source}
        >
          {playing ? <Pause size={19} aria-hidden="true" /> : <Play size={19} aria-hidden="true" />}
          {playing ? (en ? 'Pause' : 'Tạm dừng') : en ? 'Listen' : 'Nghe câu'}
        </Button>
        <Button
          size="sm"
          pressed={loop}
          onClick={() => setLoop(value => !value)}
          aria-label={en ? 'Repeat sentence' : 'Lặp câu'}
          title={en ? 'Repeat sentence' : 'Lặp câu'}
        >
          <Repeat2 size={18} />
        </Button>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <label className="inline-flex items-center gap-2">
          {en ? 'Speed' : 'Tốc độ'}
          <select
            aria-label={en ? 'Playback speed' : 'Tốc độ phát'}
            value={speed}
            onChange={event => {
              const next = Number(event.target.value);
              setSpeed(next);
              if (audioRef.current) audioRef.current.playbackRate = next;
            }}
            className="min-h-10 rounded-control border border-line bg-surface px-2"
          >
            {[0.75, 1, 1.25].map(value => (
              <option key={value} value={value}>
                {value}×
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-danger">
          <span>{error}</span>
          <button
            type="button"
            className="font-bold underline"
            onClick={() => {
              audioRef.current?.load();
              void play(true);
            }}
          >
            {en ? 'Retry' : 'Thử lại'}
          </button>
        </div>
      )}
    </div>
  );
}
