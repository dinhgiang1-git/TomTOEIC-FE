'use client';

import { ListeningIcon } from '../ui/page-icons';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Headphones, Keyboard, PanelRight } from 'lucide-react';
import type { ListeningDetail } from '../../lib/listening-api';
import { listeningRequest, listeningLessonPath } from '../../lib/listening-api';
import { videoPath, type ListeningVideoDetail } from '../../lib/listening-video-api';
import { ApiError } from '../../lib/vocabulary-api';
import { usePreferences } from '../preferences-provider';
import {
  sentenceAudioUrl,
  validManualRange,
  boundaryAction,
  cueAtTime,
  nextCueIndex,
  referenceCue,
  safeFlags,
  studioFlagsKey,
  validateTranscript,
  type CueMeta,
  type StudioCue,
  type StudioMode,
  type StudioReference,
  type StudioTranscript,
  type StudioWord,
} from '../../lib/listening-studio';
import { YouTubePlayer, type YouTubeControl } from '../study/youtube-player';
import { useAttemptDuration } from '../study/use-attempt-duration';
import { useStudyCombo } from '../study/use-study-combo';
import { useAnswerFeedback } from '../study/use-answer-feedback';
import { ComboPill } from '../study/combo-pill';
import { Button } from '../ui/button';
import { ActiveCueStage, loadIpaDictionary } from './active-cue-stage';
import { DictationCueStage } from './dictation-cue-stage';
import { createPlaybackClock, type PlaybackClock } from './playback-clock';
import { TranscriptSidebar } from './transcript-sidebar';
import { StudioPlayerBar } from './studio-player-bar';
import { ShortcutsDialog } from './shortcuts-dialog';
import { WordLookupPopover } from './word-lookup-popover';

export type StudioResume = { index: number; mode: StudioMode; positionMs?: number };

type Props = {
  lesson?: ListeningDetail;
  video?: ListeningVideoDetail;
  owner: string;
  account: boolean;
  en: boolean;
  initial: StudioResume;
  save: (value: StudioResume & { completed?: boolean }) => void;
  reload: () => void;
};

export function StudioShell({ lesson, video, owner, account, en, initial, save, reload }: Props) {
  const fromRoadmap = useSearchParams().get('from') === 'roadmap';
  const media = video ?? lesson!;
  const kind = video ? 'videos' : 'lessons';
  const path = video ? videoPath(media.id) : listeningLessonPath(media.id);
  const cues: CueMeta[] = video
    ? video.cues
    : lesson!.segments.map(c => ({ id: c.id, position: c.position }));

  const [index, setIndex] = useState(
    Math.min(Math.max(0, initial.index), Math.max(0, cues.length - 1))
  );
  const [mode, setMode] = useState<StudioMode>(initial.mode);
  const [transcript, setTranscript] = useState<StudioTranscript | null>(null);
  const [transcriptError, setTranscriptError] = useState('');
  const [retry, setRetry] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, StudioReference>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const [finished, setFinished] = useState(false);
  const [hint, setHint] = useState('');
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [flagError, setFlagError] = useState(false);
  const [flagsBusy, setFlagsBusy] = useState(false);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [ipa, setIpa] = useState(true);
  const [, setIpaReady] = useState(false);
  const [translation, setTranslation] = useState(true);
  const [autoPause, setAutoPause] = useState(initial.mode === 'dictation');
  const [loop, setLoop] = useState(false);
  const [repeatTurn, setRepeatTurn] = useState(false);
  const [rangeStart, setRangeStart] = useState<number | null>(null);
  const [rangeEnd, setRangeEnd] = useState<number | null>(null);
  const [rangeActive, setRangeActive] = useState(false);
  const [duration, setDurationState] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(100);
  const [rates, setRates] = useState(video ? [1] : [0.5, 0.75, 1, 1.25, 1.5, 2]);
  const [ready, setReady] = useState(!video);
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [mobileTranscript, setMobileTranscript] = useState(false);
  const [help, setHelp] = useState(false);
  const [word, setWord] = useState<StudioWord | null>(null);

  const audio = useRef<HTMLAudioElement>(null);
  const youtube = useRef<YouTubeControl>(null);
  const host = useRef<HTMLDivElement>(null);
  const clockRef = useRef<PlaybackClock | null>(null);
  if (!clockRef.current) clockRef.current = createPlaybackClock(initial.positionMs ?? 0);
  const clock = clockRef.current;

  const durationRef = useRef(0);
  const previousTime = useRef(0);
  const echoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const flagsController = useRef<AbortController | null>(null);
  const flagLock = useRef(false);
  const attempt = useRef(0);
  const pendingPlay = useRef(false);

  const combo = useStudyCombo();
  const feedback = useAnswerFeedback();
  const cue = cues[index];
  const result = cue ? results[cue.id] : undefined;
  const takeDuration = useAttemptDuration(
    `${owner}:${media.id}:${cue?.id}:${mode}`,
    mode === 'dictation' && !busy && !result
  );
  const t = (vi: string, english: string) => (en ? english : vi);
  const flagKey = studioFlagsKey(kind, media.id, media.contentVersion, owner);

  function setDuration(next: number) {
    if (durationRef.current === next) return;
    durationRef.current = next;
    setDurationState(next);
  }

  function cancelEcho() {
    if (echoTimer.current === null) return;
    clearTimeout(echoTimer.current);
    echoTimer.current = null;
    if (alive.current) setRepeatTurn(false);
  }

  function sentenceEnded() {
    setPlaying(false);
    if (loop) {
      seek(0);
      play();
      return;
    }
    if (autoPause) return;
    if (mode !== 'shadow') {
      navigate(1);
      return;
    }
    if (document.hidden || (!flaggedOnly && index === cues.length - 1)) return;

    // Allow time to react and repeat at a learner's pace, even at faster playback rates.
    const delay = Math.max(4000, 1000 + (1.5 * durationRef.current) / Math.min(speed, 1));
    cancelEcho();
    setRepeatTurn(true);
    echoTimer.current = setTimeout(() => {
      echoTimer.current = null;
      if (!alive.current) return;
      setRepeatTurn(false);
      if (!document.hidden) navigate(1);
    }, delay);
  }

  function pause() {
    pendingPlay.current = false;
    cancelEcho();
    if (video) youtube.current?.pause();
    else audio.current?.pause();
    setPlaying(false);
  }

  function seek(value: number) {
    cancelEcho();
    previousTime.current = value;
    clock.set(value);
    if (video) youtube.current?.seek(value);
    else if (audio.current) audio.current.currentTime = value / 1000;
  }

  function play() {
    cancelEcho();
    if (video && mobileTranscript && window.matchMedia('(max-width: 1023px)').matches) return;
    if (stale || (flaggedOnly && (!cue || !flags.has(cue.id)))) return;
    if (video) youtube.current?.play();
    else if (audio.current) {
      audio.current.playbackRate = speed;
      void audio.current
        .play()
        .catch(() =>
          setError(t('Chưa phát được audio. Thử lại nhé.', 'Audio could not play. Please retry.'))
        );
    }
  }

  function replay() {
    seek(cue?.startMs ?? (validManualRange(rangeStart, rangeEnd) ? rangeStart! : 0));
    play();
  }

  function togglePlay() {
    if (playing) {
      pause();
      return;
    }
    const currentTime = clock.get();
    if (cue?.endMs !== undefined && currentTime >= cue.endMs) seek(cue.startMs ?? 0);
    else if (!video && durationRef.current && currentTime >= durationRef.current) seek(0);
    play();
  }

  function choose(next: number, autoplay = true) {
    if (next < 0 || next >= cues.length || stale) return;
    pause();
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setIndex(next);
    setFinished(false);
    setHint('');
    setWord(null);
    setError('');
    const start = cues[next].startMs ?? 0;
    seek(start);
    save({ index: next, mode, positionMs: start });
    if (video && autoplay) play();
    else if (!video) {
      if (next === index) {
        pendingPlay.current = false;
        if (autoplay) play();
      } else {
        pendingPlay.current = autoplay;
      }
    }
  }

  function navigate(delta: number) {
    let next = nextCueIndex(cues, index, delta, flaggedOnly ? flags : undefined);
    if (next < 0 && flaggedOnly) {
      const eligible = cues.map((c, i) => (flags.has(c.id) ? i : -1)).filter(i => i >= 0);
      next = delta > 0 ? (eligible[0] ?? -1) : (eligible.at(-1) ?? -1);
    }
    choose(next);
  }

  function changeMode(next: StudioMode) {
    if (next === mode) return;
    pause();
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setWord(null);
    setTranscript(null);
    setTranscriptError('');
    setError('');
    setHint('');
    setMode(next);
    if (next === 'dictation') setAutoPause(true);
    save({ index, mode: next, positionMs: clock.get() });
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      abort.current?.abort();
      flagsController.current?.abort();
      cancelEcho();
    };
  }, []);

  useEffect(() => {
    if (!ipa) return;
    void loadIpaDictionary?.().then(() => {
      if (alive.current) setIpaReady(true);
    });
  }, [ipa]);

  useEffect(() => {
    if (mode !== 'shadow' || !cues.length || (video && !video.capabilities.timedTranscript)) return;
    const c = new AbortController();
    setTranscriptError('');
    listeningRequest<StudioTranscript>(
      path + '/transcript?' + new URLSearchParams({ contentVersion: media.contentVersion }),
      {
        signal: c.signal,
      }
    )
      .then(v => {
        const safe = validateTranscript(v, media.id, media.contentVersion, cues);
        if (!c.signal.aborted) setTranscript(safe);
      })
      .catch(e => {
        if (!c.signal.aborted) {
          setTranscriptError(t('Chưa tải được bản chép.', 'Transcript could not load.'));
          if (e instanceof ApiError && e.status === 409) setStale(true);
        }
      });
    return () => c.abort();
  }, [mode, path, media.contentVersion, retry]);

  useEffect(() => {
    const c = new AbortController();
    flagsController.current = c;
    setFlagError(false);
    setFlagsBusy(true);
    if (!account) {
      try {
        setFlags(
          new Set(
            safeFlags(
              JSON.parse(localStorage.getItem(flagKey) || '[]'),
              cues.map(c => c.id)
            )
          )
        );
      } catch {
        setFlagError(true);
      }
      setFlagsBusy(false);
    } else {
      listeningRequest<{ id: string; contentVersion: string; cueIds: string[] }>(
        `/me/${kind}/${media.id}/flags`,
        {
          private: true,
          signal: c.signal,
        }
      )
        .then(v => {
          if (v.id !== media.id || v.contentVersion !== media.contentVersion)
            throw Error('Stale flags');
          if (!c.signal.aborted)
            setFlags(
              new Set(
                safeFlags(
                  v.cueIds,
                  cues.map(c => c.id)
                )
              )
            );
        })
        .catch(() => {
          if (!c.signal.aborted) setFlagError(true);
        })
        .finally(() => {
          if (!c.signal.aborted) setFlagsBusy(false);
        });
    }
    return () => c.abort();
  }, [flagKey, account, retry]);

  async function toggleFlag(id: string) {
    if (flagsBusy || flagLock.current || stale) return;
    flagLock.current = true;
    setFlagsBusy(true);
    setFlagError(false);
    const next = new Set(flags);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    try {
      if (account) {
        const v = await listeningRequest<{ id: string; contentVersion: string; cueIds: string[] }>(
          `/me/${kind}/${media.id}/flags`,
          {
            private: true,
            method: flags.has(id) ? 'DELETE' : 'PUT',
            body: { contentVersion: media.contentVersion, cueId: id },
            signal: flagsController.current?.signal,
          }
        );
        if (v.id !== media.id || v.contentVersion !== media.contentVersion)
          throw Error('Stale flags');
        if (alive.current && !flagsController.current?.signal.aborted)
          setFlags(
            new Set(
              safeFlags(
                v.cueIds,
                cues.map(c => c.id)
              )
            )
          );
      } else {
        localStorage.setItem(flagKey, JSON.stringify([...next]));
        setFlags(next);
      }
    } catch (e) {
      if (alive.current) {
        setFlagError(true);
        if (e instanceof ApiError && e.status === 409) setStale(true);
      }
    } finally {
      flagLock.current = false;
      if (alive.current) setFlagsBusy(false);
    }
  }

  const { preferences } = usePreferences();
  const src = sentenceAudioUrl(lesson?.segments[index], preferences.voice);

  useEffect(() => {
    cancelEcho();
  }, [src, autoPause, loop, flaggedOnly, flags]);

  useEffect(() => {
    if (video) return;
    const a = audio.current;
    setDuration(0);
    clock.set(0);
    previousTime.current = 0;
    setPlaying(false);
    if (a) {
      a.playbackRate = speed;
      a.volume = volume / 100;
    }
    return () => a?.pause();
  }, [index, src]);

  function onTime(position: number, length: number) {
    clock.set(position);
    if (length > 0 && length !== durationRef.current) setDuration(length);
    if (!cue) {
      if (
        rangeActive &&
        validManualRange(rangeStart, rangeEnd) &&
        previousTime.current < rangeEnd! &&
        position >= rangeEnd!
      ) {
        if (loop) {
          seek(rangeStart!);
          play();
        } else pause();
      } else previousTime.current = position;
      return;
    }
    const edge = boundaryAction(position, previousTime.current, cue, loop, autoPause, flaggedOnly);
    previousTime.current = position;
    if (edge === 'advance') {
      navigate(1);
    } else if (edge === 'loop') {
      seek(cue.startMs ?? 0);
      play();
    } else if (edge === 'pause') {
      pause();
    } else if (video && !autoPause && !loop) {
      const active = cueAtTime(cues, position);
      if (active >= 0 && active !== index) {
        if (flaggedOnly && !flags.has(cues[active].id)) navigate(1);
        else setIndex(active);
      }
    }
  }

  const latest = useRef({ onTime });
  latest.current = { onTime };

  useEffect(() => {
    if (video || !playing) return;
    const timer = setInterval(() => {
      const a = audio.current;
      if (a)
        latest.current.onTime(
          a.currentTime * 1000,
          Number.isFinite(a.duration) ? a.duration * 1000 : 0
        );
    }, 60);
    return () => clearInterval(timer);
  }, [playing, video]);

  useEffect(() => {
    if (!video || !mobileTranscript) return;
    const mediaQuery = window.matchMedia('(max-width: 1023px)');
    const changed = () => {
      if (mediaQuery.matches) pause();
    };
    changed();
    mediaQuery.addEventListener('change', changed);
    return () => mediaQuery.removeEventListener('change', changed);
  }, [mobileTranscript, video]);

  useEffect(() => {
    const hidden = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, []);

  async function submit(reveal = false) {
    if (!cue || busy || abort.current || stale || (!reveal && !answers[cue.id]?.trim())) return;
    const c = new AbortController();
    abort.current = c;
    setBusy(true);
    setError('');
    const attemptId = ++attempt.current;
    try {
      const endpoint =
        path +
        (video ? '/cues/' : '/segments/') +
        encodeURIComponent(cue.id) +
        (reveal ? '/reveal' : '/check');
      const v = await listeningRequest<StudioReference>(endpoint, {
        method: 'POST',
        private: !reveal && account,
        signal: c.signal,
        body: {
          contentVersion: media.contentVersion,
          ...(!reveal ? { answer: answers[cue.id], durationMs: takeDuration() } : {}),
        },
      });
      if (c.signal.aborted || !alive.current) return;
      if (
        v.contentVersion !== media.contentVersion ||
        typeof v.referenceText !== 'string' ||
        (!reveal && typeof v.correct !== 'boolean')
      ) {
        throw Error('Invalid grading response');
      }
      setResults(old => ({ ...old, [cue.id]: v }));
      if (!reveal) {
        const state = combo.record(v.correct === true, `${cue.id}:${attemptId}`);
        feedback.play(v.correct === true, state.streak);
      }
      pause();
    } catch (e) {
      if (!c.signal.aborted) {
        setError(
          e instanceof ApiError && e.status === 409
            ? t('Bài đã đổi nội dung. Hãy tải lại.', 'Content changed. Reload the lesson.')
            : t(
                'Chưa kiểm tra được. Câu bạn gõ vẫn được giữ; hãy thử lại.',
                'Could not check. Your answer is preserved; please retry.'
              )
        );
        if (e instanceof ApiError && e.status === 409) setStale(true);
      }
    } finally {
      if (!c.signal.aborted) {
        abort.current = null;
        setBusy(false);
      }
    }
  }

  function changeSpeed(value: number) {
    if (!rates.includes(value)) return;
    setSpeed(value);
    if (video) youtube.current?.rate(value);
    else if (audio.current) audio.current.playbackRate = value;
  }

  function changeVolume(value: number) {
    setVolume(value);
    if (video) youtube.current?.volume(value);
    else if (audio.current) audio.current.volume = value / 100;
  }

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (
      e.defaultPrevented ||
      e.repeat ||
      e.isComposing ||
      help ||
      word ||
      document.querySelector('dialog[open]')
    )
      return;
    const target = e.target as HTMLElement;
    const input = target?.matches('input,textarea,select,[contenteditable="true"]');
    if (input) {
      if ((e.ctrlKey && e.code === 'Space') || (e.altKey && e.key.toLowerCase() === 'r')) {
        e.preventDefault();
        replay();
      } else if (e.altKey && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        navigate(e.key === 'ArrowLeft' ? -1 : 1);
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Keep sentence navigation available after using player controls without hijacking Space or form keys.
    const sentenceArrow =
      (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
      target?.closest('.studio-player-bar button, .studio-modes button');
    if (target?.closest('button,a') && !sentenceArrow) return;
    const k = e.key.toLowerCase();
    if ([' ', 'r', 'arrowleft', 'arrowright', 'l', 'p', 't', 'i', '[', ']', 'f', '?'].includes(k))
      e.preventDefault();
    else return;
    if (k === ' ') togglePlay();
    else if (k === 'r') replay();
    else if (k === 'arrowleft' || k === 'arrowright') navigate(k === 'arrowleft' ? -1 : 1);
    else if (k === 'l') {
      if (cue || validManualRange(rangeStart, rangeEnd)) {
        setLoop(v => !v);
        if (!cue) setRangeActive(true);
      }
    } else if (k === 'p' && cue) setAutoPause(v => !v);
    else if (k === 't') setTranslation(v => !v);
    else if (k === 'i') setIpa(v => !v);
    else if (k === 'f' && cue) void toggleFlag(cue.id);
    else if (k === '?') setHelp(true);
    else if (k === '[' || k === ']') {
      const at = rates.indexOf(speed);
      const value = rates[Math.max(0, Math.min(rates.length - 1, at + (k === '[' ? -1 : 1)))];
      changeSpeed(value);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const content: Record<string, StudioCue> = {};
  if (mode === 'shadow') for (const c of transcript?.cues ?? []) content[c.id] = c;
  for (const c of cues) if (results[c.id]) content[c.id] = referenceCue(c, results[c.id]);
  const opened = new Set(Object.keys(results));

  function finish() {
    pause();
    setFinished(true);
    save({ index, mode, positionMs: clock.get(), completed: true });
  }

  const stageCue = cue ? content[cue.id] : undefined;
  const displayCue =
    stageCue && !video && duration > 0 ? { ...stageCue, startMs: 0, endMs: duration } : stageCue;

  async function requestHint() {
    if (!cue || busy || abort.current || stale) return;
    const c = new AbortController();
    abort.current = c;
    setBusy(true);
    setError('');
    try {
      const v = await listeningRequest<{
        contentVersion: string;
        position: number;
        nextWord?: string;
      }>(path + (video ? '/cues/' : '/segments/') + encodeURIComponent(cue.id) + '/hint', {
        method: 'POST',
        body: { contentVersion: media.contentVersion, answer: answers[cue.id] ?? '' },
        signal: c.signal,
      });
      if (c.signal.aborted) return;
      if (
        v.contentVersion !== media.contentVersion ||
        !Number.isInteger(v.position) ||
        v.position < 0 ||
        (v.nextWord !== undefined && typeof v.nextWord !== 'string')
      ) {
        throw Error('Invalid hint');
      }
      setHint(
        v.nextWord
          ? t('Từ tiếp theo: ', 'Next word: ') + v.nextWord
          : t(
              'Đã khớp hết từ; kiểm tra phần gõ thừa.',
              'All expected words match; check extra input.'
            )
      );
    } catch (e) {
      if (!c.signal.aborted) {
        setError(t('Chưa tải được gợi ý. Hãy thử lại.', 'Hint unavailable. Please retry.'));
        if (e instanceof ApiError && e.status === 409) setStale(true);
      }
    } finally {
      if (!c.signal.aborted) {
        abort.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <div
      ref={host}
      className={
        'listening-studio ' +
        (showTranscript ? 'has-transcript ' : '') +
        (expanded ? 'studio-expanded ' : '') +
        (mobileTranscript ? 'show-transcript' : '')
      }
    >
      <div className="studio-topbar">
        <div role="group" aria-label={t('Chế độ luyện', 'Practice mode')} className="studio-modes">
          <Button size="sm" pressed={mode === 'shadow'} onClick={() => changeMode('shadow')}>
            Shadowing
          </Button>
          <Button
            size="sm"
            pressed={mode === 'dictation'}
            disabled={!media.capabilities.dictation || !cues.length}
            onClick={() => changeMode('dictation')}
          >
            Dictation
          </Button>
        </div>
        <div className="studio-utilities">
          <Button
            size="sm"
            className="studio-transcript-toggle"
            pressed={showTranscript}
            onClick={() => {
              setShowTranscript(v => {
                if (v) setExpanded(false);
                return !v;
              });
            }}
          >
            <PanelRight size={15} />
            {showTranscript
              ? t('Ẩn bản chép', 'Hide transcript')
              : t('Hiện bản chép', 'Show transcript')}
          </Button>
          {video && (
            <Button
              size="sm"
              pressed={collapsed}
              onClick={() => {
                if (!collapsed) pause();
                setCollapsed(v => !v);
              }}
            >
              {collapsed ? <Eye size={15} /> : <EyeOff size={15} />}
              {collapsed ? t('Hiện video', 'Show video') : t('Ẩn video', 'Hide video')}
            </Button>
          )}
          <Button size="sm" onClick={() => setHelp(true)}>
            <Keyboard size={15} />
            {t('Phím tắt', 'Shortcuts')}
          </Button>
        </div>
      </div>

      {stale && (
        <div className="studio-warning" role="alert">
          {t(
            'Nội dung đã đổi. Tải lại bài trước khi tiếp tục.',
            'Content changed. Reload before continuing.'
          )}{' '}
          <Button onClick={reload}>{t('Tải lại bài', 'Reload lesson')}</Button>
        </div>
      )}

      <div className="studio-mobile-tabs">
        <Button pressed={!mobileTranscript} onClick={() => setMobileTranscript(false)}>
          {t('Luyện tập', 'Practice')}
        </Button>
        <Button
          pressed={mobileTranscript}
          onClick={() => {
            pause();
            setMobileTranscript(true);
          }}
        >
          {t('Bản chép', 'Transcript')}
        </Button>
      </div>

      <div className="studio-layout">
        <div
          className="studio-main"
          role="region"
          aria-label={t('Khu vực luyện nghe', 'Listening practice workspace')}
        >
          <header className="studio-header">
            <Link
              href={
                fromRoadmap ? '/lo-trinh/' : '/luyen-nghe/?source=' + (video ? 'video' : 'audio')
              }
              className="studio-back-link"
              onNavigate={event => {
                if (!fromRoadmap) return;
                // Use the original history entry to restore the open session and its scroll position.
                const nav = (
                  window as Window & {
                    navigation?: {
                      currentEntry?: { index: number };
                      entries(): { url?: string }[];
                    };
                  }
                ).navigation;
                const previous = nav?.entries()[(nav.currentEntry?.index ?? 0) - 1]?.url;
                if (previous && new URL(previous).pathname === '/lo-trinh/') {
                  event.preventDefault();
                  window.history.back();
                }
              }}
            >
              <ArrowLeft size={14} />
              <span>{t('Quay lại', 'Back')}</span>
            </Link>
            <span className="studio-level">{media.level}</span>
            <h1 title={media.title}>
              <ListeningIcon /> {media.title}
            </h1>
          </header>

          {video ? (
            <div className={'studio-video ' + (collapsed ? 'is-collapsed' : '')}>
              <YouTubePlayer
                ref={youtube}
                youtubeId={video.media.youtubeId}
                title={video.title}
                en={en}
                loop={false}
                onReady={available => {
                  setRates(available.length ? available : [1]);
                  youtube.current?.rate(speed);
                  youtube.current?.volume(volume);
                  seek(initial.positionMs ?? cue?.startMs ?? 0);
                }}
                onAvailabilityChange={setReady}
                onTime={onTime}
                onStateChange={setPlaying}
                onPause={position => {
                  setPlaying(false);
                  save({ index, mode, positionMs: position });
                }}
              />
            </div>
          ) : (
            <div className="studio-audio">
              <Headphones size={22} />
              <strong>
                {repeatTurn
                  ? t('Đến lượt bạn', 'Your turn')
                  : t('Audio từng câu', 'Sentence audio')}{' '}
                · {index + 1}/{cues.length}
              </strong>
              <audio
                ref={audio}
                src={src}
                preload="metadata"
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onError={() =>
                  setError(t('Audio tạm thời chưa khả dụng.', 'Audio is temporarily unavailable.'))
                }
                onLoadedMetadata={e => {
                  const a = e.currentTarget;
                  a.playbackRate = speed;
                  a.volume = volume / 100;
                  setReady(!!src);
                  setDuration(Number.isFinite(a.duration) ? a.duration * 1000 : 0);
                  if (pendingPlay.current) {
                    pendingPlay.current = false;
                    play();
                  }
                }}
                onEnded={sentenceEnded}
              />
            </div>
          )}

          {video && !cues.length && (
            <details className="studio-manual-range">
              <summary>{t('Lặp đoạn A–B', 'A–B practice range')}</summary>
              <div>
                <Button
                  size="xs"
                  onClick={() => {
                    const start = youtube.current?.time() ?? clock.get();
                    setRangeStart(start);
                    if (rangeEnd !== null && rangeEnd - start < 1000) setRangeEnd(null);
                    setRangeActive(false);
                  }}
                >
                  {t('Đặt A', 'Set A')} ·{' '}
                  {rangeStart === null ? '—' : Math.floor(rangeStart / 1000) + 's'}
                </Button>
                <Button
                  size="xs"
                  disabled={rangeStart === null}
                  onClick={() => {
                    setRangeEnd(youtube.current?.time() ?? clock.get());
                    setRangeActive(false);
                  }}
                >
                  {t('Đặt B', 'Set B')} ·{' '}
                  {rangeEnd === null ? '—' : Math.floor(rangeEnd / 1000) + 's'}
                </Button>
                <Button
                  size="xs"
                  disabled={!ready || !validManualRange(rangeStart, rangeEnd)}
                  onClick={() => {
                    setRangeActive(true);
                    seek(rangeStart!);
                    play();
                  }}
                >
                  {t('Nghe đoạn A–B', 'Play A–B')}
                </Button>
                <Button
                  size="xs"
                  onClick={() => {
                    setRangeStart(null);
                    setRangeEnd(null);
                    setRangeActive(false);
                    setLoop(false);
                  }}
                >
                  {t('Xóa đoạn', 'Clear range')}
                </Button>
              </div>
              {rangeEnd !== null && !validManualRange(rangeStart, rangeEnd) && (
                <p role="status">
                  {t('B cần nằm sau A ít nhất 1 giây.', 'B must be at least one second after A.')}
                </p>
              )}
            </details>
          )}

          <StudioPlayerBar
            sentenceControls={!!cue}
            canLoop={!!cue || validManualRange(rangeStart, rangeEnd)}
            clock={clock}
            duration={duration}
            playing={playing}
            loop={loop}
            autoPause={autoPause}
            translation={translation}
            ipa={ipa}
            speed={speed}
            rates={rates}
            volume={volume}
            ready={ready && !stale}
            previous={() => navigate(-1)}
            next={() => navigate(1)}
            replay={replay}
            togglePlay={togglePlay}
            setLoop={v => {
              setLoop(v);
              if (!cue && validManualRange(rangeStart, rangeEnd)) setRangeActive(true);
            }}
            setAutoPause={setAutoPause}
            setTranslation={setTranslation}
            setIpa={setIpa}
            setSpeed={changeSpeed}
            setVolume={changeVolume}
            seek={seek}
            expand={() => setExpanded(v => !v)}
            en={en}
          />

          {mode === 'dictation' && cue ? (
            <div className="studio-stage-card">
              <div className="studio-combo">
                <ComboPill combo={combo} en={en} />
              </div>
              <DictationCueStage
                answer={answers[cue.id] ?? ''}
                setAnswer={v => {
                  setHint('');
                  setAnswers(old => ({ ...old, [cue.id]: v }));
                }}
                result={result}
                hint={hint}
                requestHint={() => void requestHint()}
                busy={busy || stale}
                error={error}
                submit={v => void submit(v)}
                next={() => (!flaggedOnly && index === cues.length - 1 ? finish() : navigate(1))}
                en={en}
              />
            </div>
          ) : (
            <>
              {!transcript &&
              !displayCue &&
              !transcriptError &&
              cues.length > 0 &&
              (!video || video.capabilities.timedTranscript) ? (
                <p className="studio-active-empty" role="status">
                  {t('Đang tải bản chép…', 'Loading transcript…')}
                </p>
              ) : (
                <ActiveCueStage
                  key={cue?.id}
                  cue={displayCue}
                  ipa={ipa}
                  translation={translation}
                  clock={clock}
                  onWord={w => {
                    pause();
                    setWord(w);
                  }}
                  pause={pause}
                  en={en}
                />
              )}
              {error && (
                <p className="studio-inline-alert" role="alert">
                  {error}
                </p>
              )}
              {transcriptError && (
                <p className="studio-inline-alert" role="alert">
                  {transcriptError}{' '}
                  <Button size="xs" onClick={() => setRetry(v => v + 1)}>
                    {t('Thử lại', 'Retry')}
                  </Button>
                </p>
              )}
            </>
          )}
        </div>

        <div className="studio-sidebar">
          <TranscriptSidebar
            cues={cues}
            content={content}
            mode={mode}
            opened={opened}
            index={index}
            flags={flags}
            flaggedOnly={flaggedOnly}
            setFlaggedOnly={v => {
              pause();
              setFlaggedOnly(v);
              if (v && cue && !flags.has(cue.id)) {
                const first = cues.findIndex(c => flags.has(c.id));
                choose(first, false);
              }
            }}
            toggleFlag={id => void toggleFlag(id)}
            choose={choose}
            ipa={ipa}
            translation={translation}
            setIpa={setIpa}
            setTranslation={setTranslation}
            clock={video ? clock : undefined}
            onWord={w => {
              pause();
              setWord(w);
            }}
            en={en}
            expand={expanded}
            setExpand={setExpanded}
            visible={showTranscript || mobileTranscript}
          />
          {flagError && (
            <p className="studio-inline-alert" role="alert">
              {t('Chưa tải hoặc lưu được cờ câu.', 'Sentence flags could not load or save.')}{' '}
              <Button size="xs" onClick={() => setRetry(v => v + 1)}>
                {t('Thử lại', 'Retry')}
              </Button>
            </p>
          )}
        </div>
      </div>

      {cues.length > 0 && index === cues.length - 1 && (
        <div className="studio-finish">
          {finished ? (
            <p role="status">
              {t(
                'Đã hoàn thành lượt luyện. Vị trí hoàn thành đã được ghi nhận.',
                'Practice complete. Completion position recorded.'
              )}
            </p>
          ) : (
            <Button variant="primary" onClick={finish}>
              {t('Hoàn thành lượt luyện', 'Finish practice')}
            </Button>
          )}
          <Button onClick={() => choose(0, false)}>
            {t('Về đầu bài', 'Back to first sentence')}
          </Button>
        </div>
      )}

      {help && <ShortcutsDialog en={en} onClose={() => setHelp(false)} />}
      {word && <WordLookupPopover word={word} en={en} onClose={() => setWord(null)} />}
    </div>
  );
}
