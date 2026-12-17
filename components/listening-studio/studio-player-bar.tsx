'use client';

import {
  Languages,
  Maximize2,
  Pause,
  Play,
  Repeat2,
  Scissors,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { Button } from '../ui/button';
import { videoTime } from '../../lib/listening-video-api';
import { usePlaybackTime, type PlaybackClock } from './playback-clock';

function StudioTimeline({
  clock,
  time,
  duration,
  ready,
  seek,
  en,
}: {
  clock?: PlaybackClock;
  time?: number;
  duration: number;
  ready: boolean;
  seek: (v: number) => void;
  en: boolean;
}) {
  const currentTime = usePlaybackTime(clock, time ?? 0);
  return (
    <>
      <input
        type="range"
        min={0}
        max={duration || 1}
        step={50}
        value={Math.min(currentTime, duration || 1)}
        disabled={!duration || !ready}
        aria-label={en ? 'Playback position' : 'Vị trí phát'}
        onChange={e => seek(Number(e.target.value))}
      />
      <span className="studio-time-readout">
        {videoTime(currentTime)} / {duration ? videoTime(duration) : '—:—'}
      </span>
    </>
  );
}

export function StudioPlayerBar({
  sentenceControls,
  canLoop,
  time,
  clock,
  duration,
  playing,
  loop,
  autoPause,
  translation,
  ipa,
  speed,
  rates,
  volume,
  ready,
  previous,
  next,
  togglePlay,
  setLoop,
  setAutoPause,
  setTranslation,
  setIpa,
  setSpeed,
  setVolume,
  seek,
  expand,
  en,
}: {
  sentenceControls: boolean;
  canLoop: boolean;
  time?: number;
  clock?: PlaybackClock;
  duration: number;
  playing: boolean;
  loop: boolean;
  autoPause: boolean;
  translation: boolean;
  ipa: boolean;
  speed: number;
  rates: number[];
  volume: number;
  ready: boolean;
  previous: () => void;
  next: () => void;
  replay: () => void;
  togglePlay: () => void;
  setLoop: (v: boolean) => void;
  setAutoPause: (v: boolean) => void;
  setTranslation: (v: boolean) => void;
  setIpa: (v: boolean) => void;
  setSpeed: (v: number) => void;
  setVolume: (v: number) => void;
  seek: (v: number) => void;
  expand: () => void;
  en: boolean;
}) {
  return (
    <div className="studio-player-bar">
      <div className="studio-timeline">
        <StudioTimeline
          clock={clock}
          time={time}
          duration={duration}
          ready={ready}
          seek={seek}
          en={en}
        />
        <div className="studio-volume-control">
          <button
            type="button"
            className="studio-mute-btn"
            aria-label={
              volume === 0 ? (en ? 'Unmute' : 'Bật âm thanh') : en ? 'Mute' : 'Tắt âm thanh'
            }
            onClick={() => setVolume(volume > 0 ? 0 : 100)}
          >
            <span
              className="tom-speaker"
              data-volume={volume === 0 ? 'muted' : volume < 50 ? 'low' : 'full'}
              aria-hidden="true"
            />
          </button>
          <input
            type="range"
            className="studio-volume-slider"
            min={0}
            max={100}
            step={1}
            value={volume}
            aria-label={en ? 'Volume' : 'Âm lượng'}
            onChange={e => setVolume(Number(e.target.value))}
          />
        </div>
      </div>
      <div className="studio-controls-row">
        <div
          className="studio-transport"
          role="group"
          aria-label={en ? 'Playback controls' : 'Điều khiển phát'}
        >
          <Button
            size="sm"
            onClick={previous}
            disabled={!sentenceControls}
            aria-label={en ? 'Previous sentence' : 'Câu trước'}
          >
            <SkipBack size={16} />
          </Button>
          <Button
            size="sm"
            pressed={loop}
            disabled={!canLoop}
            onClick={() => setLoop(!loop)}
            aria-label={en ? 'Loop sentence' : 'Lặp câu'}
          >
            <Repeat2 size={16} />
          </Button>
          <Button
            variant="primary"
            size="md"
            className="studio-play"
            onClick={togglePlay}
            disabled={!ready}
            aria-label={playing ? (en ? 'Pause' : 'Tạm dừng') : en ? 'Play' : 'Phát'}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </Button>
          <Button
            size="sm"
            onClick={next}
            disabled={!sentenceControls}
            aria-label={en ? 'Next sentence' : 'Câu tiếp'}
          >
            <SkipForward size={16} />
          </Button>
          <Button
            size="sm"
            onClick={expand}
            aria-label={en ? 'Expand player' : 'Mở rộng trình phát'}
          >
            <Maximize2 size={15} />
          </Button>
        </div>
        <div className="studio-toggles">
          <Button
            size="xs"
            pressed={autoPause}
            disabled={!sentenceControls}
            onClick={() => setAutoPause(!autoPause)}
          >
            <Scissors size={13} aria-hidden="true" />
            {en ? 'Auto-pause' : 'Tự ngắt câu'}
          </Button>
          <Button size="xs" pressed={translation} onClick={() => setTranslation(!translation)}>
            <Languages size={13} aria-hidden="true" />
            {en ? 'Translation' : 'Bản dịch'}
          </Button>
          <Button size="xs" pressed={ipa} onClick={() => setIpa(!ipa)}>
            {en ? 'IPA' : 'Phiên âm'}
          </Button>
          <label className="studio-speed">
            <span className="sr-only">{en ? 'Speed' : 'Tốc độ'}</span>
            <select
              aria-label={en ? 'Playback speed' : 'Tốc độ phát'}
              value={speed}
              onChange={e => setSpeed(Number(e.target.value))}
            >
              {rates.map(v => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
