'use client';

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { loadYouTubeApi, type YouTubeInstance } from '../../lib/youtube-player';
import { Button } from '../ui/button';

export type PlaybackRange = { startMs: number; endMs: number };
export type YouTubeControl = {
  play(): void;
  pause(): void;
  seek(ms: number): void;
  time(): number;
  rate(value: number): void;
  volume(value: number): void;
  volumeLevel(): number;
  mute(value: boolean): void;
};
type Props = {
  youtubeId: string;
  title: string;
  en: boolean;
  range?: PlaybackRange;
  loop: boolean;
  onReady(rates: number[]): void;
  onAvailabilityChange(ready: boolean): void;
  onTime(positionMs: number, durationMs: number): void;
  onPause(positionMs: number): void;
  onStateChange?(playing: boolean): void;
  ref?: Ref<YouTubeControl>;
};
export function YouTubePlayer({
  youtubeId,
  title,
  en,
  range,
  loop,
  onReady,
  onAvailabilityChange,
  onTime,
  onPause,
  onStateChange,
  ref,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubeInstance | null>(null);
  const latest = useRef({
    range,
    loop,
    onReady,
    onAvailabilityChange,
    onTime,
    onPause,
    onStateChange,
  });
  useEffect(() => {
    latest.current = { range, loop, onReady, onAvailabilityChange, onTime, onPause, onStateChange };
  }, [range, loop, onReady, onAvailabilityChange, onTime, onPause, onStateChange]);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'blocked' | 'error'>('loading');
  useImperativeHandle(
    ref,
    () => ({
      play: () => player.current?.playVideo(),
      pause: () => player.current?.pauseVideo(),
      seek: ms => player.current?.seekTo(Math.max(0, ms) / 1000, true),
      time: () => Math.round((player.current?.getCurrentTime() ?? 0) * 1000),
      rate: value => player.current?.setPlaybackRate(value),
      volume: value => player.current?.setVolume(Math.max(0, Math.min(100, value))),
      volumeLevel: () => player.current?.getVolume() ?? 100,
      mute: value => (value ? player.current?.mute() : player.current?.unMute()),
    }),
    []
  );
  useEffect(() => {
    let alive = true;
    let instance: YouTubeInstance | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let readyTimeout: ReturnType<typeof setTimeout> | undefined;
    const container = host.current;
    setStatus('loading');
    latest.current.onAvailabilityChange(false);
    function failed() {
      if (!alive) return;
      clearTimeout(readyTimeout);
      setStatus('error');
      latest.current.onAvailabilityChange(false);
    }
    function pauseWhenHidden() {
      if (document.visibilityState === 'hidden') player.current?.pauseVideo();
    }
    document.addEventListener('visibilitychange', pauseWhenHidden);
    loadYouTubeApi()
      .then(api => {
        if (!alive || !container) return;
        const target = document.createElement('div');
        container.replaceChildren(target);
        readyTimeout = setTimeout(failed, 15000);
        instance = new api.Player(target, {
          host: 'https://www.youtube-nocookie.com',
          videoId: youtubeId,
          width: '100%',
          height: '100%',
          playerVars: {
            origin: window.location.origin,
            playsinline: 1,
            autoplay: 0,
            controls: 0,
            fs: 0,
            rel: 0,
            cc_load_policy: 0,
            iv_load_policy: 3,
            disablekb: 1,
          },
          events: {
            onReady: event => {
              if (!alive) return;
              clearTimeout(readyTimeout);
              player.current = event.target;
              const frame = event.target.getIframe();
              frame.title = title;
              frame.referrerPolicy = 'strict-origin-when-cross-origin';
              try {
                event.target.unloadModule?.('captions');
                event.target.unloadModule?.('cc');
                event.target.setOption?.('captions', 'track', {});
              } catch {
                // Ignore if captions module is not loaded yet.
              }
              setStatus('ready');
              latest.current.onAvailabilityChange(true);
              latest.current.onReady(event.target.getAvailablePlaybackRates());
              timer = setInterval(() => {
                if (!alive || !player.current) return;
                const p = player.current;
                if (p.getPlayerState() !== 1) return;
                const time = Math.round(p.getCurrentTime() * 1000);
                const duration = Math.round(p.getDuration() * 1000);
                latest.current.onTime(time, duration);
                const segment = latest.current.range;
                if (segment && p.getPlayerState() === 1 && time >= segment.endMs) {
                  if (latest.current.loop) {
                    p.seekTo(segment.startMs / 1000, true);
                  } else p.pauseVideo();
                }
              }, 60);
            },
            onApiChange: event => {
              if (!alive) return;
              try {
                event.target.unloadModule?.('captions');
                event.target.unloadModule?.('cc');
                event.target.setOption?.('captions', 'track', {});
              } catch {
                // Ignore if captions module is already unloaded.
              }
            },
            onError: failed,
            onAutoplayBlocked: () => {
              if (alive) setStatus('blocked');
            },
            onStateChange: event => {
              if (!alive) return;
              latest.current.onStateChange?.(event.data === 1);
              if (event.data === 1 && player.current) {
                try {
                  player.current.unloadModule?.('captions');
                  player.current.unloadModule?.('cc');
                  player.current.setOption?.('captions', 'track', {});
                } catch {
                  // Ignore if captions module is already unloaded.
                }
                setStatus('ready');
                latest.current.onAvailabilityChange(true);
              }
              const selection = latest.current.range;
              if (
                event.data === 0 &&
                selection &&
                latest.current.loop &&
                document.visibilityState === 'visible'
              ) {
                instance?.seekTo(selection.startMs / 1000, true);
                instance?.playVideo();
                return;
              }
              if (event.data === 2 || event.data === 0)
                latest.current.onPause(Math.round((instance?.getCurrentTime() ?? 0) * 1000));
            },
          },
        });
      })
      .catch(failed);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      clearInterval(timer);
      clearTimeout(readyTimeout);
      player.current = null;
      instance?.destroy();
      container?.replaceChildren();
    };
  }, [youtubeId, title, attempt]);
  return (
    <div className="min-w-0">
      <div
        ref={host}
        className="aspect-video min-h-[200px] w-full bg-black [&_iframe]:block [&_iframe]:h-full [&_iframe]:min-h-[200px] [&_iframe]:w-full"
      />
      <div
        className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-2 text-ui text-ink-muted"
        role="status"
        aria-live="polite"
      >
        <span>
          {status === 'loading'
            ? en
              ? 'Loading YouTube…'
              : 'Đang tải YouTube…'
            : status === 'error'
              ? en
                ? 'This video could not play here. Retry or open it on YouTube.'
                : 'Chưa phát được video tại đây. Bạn có thể thử lại hoặc mở trên YouTube.'
              : status === 'blocked'
                ? en
                  ? 'Press Play on the video to start.'
                  : 'Bấm nút phát trên video để bắt đầu.'
                : null}
        </span>
        {status === 'error' && (
          <Button size="xs" onClick={() => setAttempt(value => value + 1)}>
            {en ? 'Retry' : 'Thử lại'}
          </Button>
        )}
      </div>
    </div>
  );
}
