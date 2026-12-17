'use client';
import { usePremiumPrompt } from './premium-prompt';
import { PremiumMark } from './premium-mark';

import {TurnHint} from './turn-hint';
import {useContentAccess} from './use-content-access';
import { SpeakingIcon } from './ui/page-icons';
import { StableContent } from './ui/stable-content';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  Lightbulb,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Timer,
  Trophy,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  countTranscriptWords,
  loadSpeakingHistory,
  loadSpeakingPromptDetail,
  loadSpeakingPrompts,
  speakingDifficultyLabel,
  speakingTaskLabel,
  submitSpeakingAttempt,
  type SpeakingAttempt,
  type SpeakingHistoryResponse,
  type SpeakingPromptDetail,
  type SpeakingPromptSummary,
  type SpeakingTaskType,
} from '../lib/speaking-api';
import { buttonBaseClass, buttonSizes, buttonVariants, cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ListSkeleton } from './ui/loading-skeleton';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';
import { usePageTitle } from './ui-text';

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = { isFinal: boolean; [index: number]: SpeechRecognitionAlternativeLike };
type SpeechRecognitionEventLike = { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const TASK_ORDER: SpeakingTaskType[] = [
  'READ_ALOUD',
  'DESCRIBE_PICTURE',
  'RESPOND_QUESTIONS',
  'EXPRESS_OPINION',
];

const TASK_META: Record<
  SpeakingTaskType,
  { tone: 'blue' | 'amber' | 'emerald' | 'violet'; partCode: string }
> = {
  READ_ALOUD: { tone: 'blue', partCode: 'TOEIC Q1–2' },
  DESCRIBE_PICTURE: { tone: 'amber', partCode: 'TOEIC Q3–4' },
  RESPOND_QUESTIONS: { tone: 'emerald', partCode: 'TOEIC Q5–7' },
  EXPRESS_OPINION: { tone: 'violet', partCode: 'TOEIC Q11' },
};

type StudioPhase = 'idle' | 'prep' | 'requesting' | 'recording' | 'ready';

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function FixedDigits({ value }: { value: string }) {
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex items-center">
        {value.split('').map((ch, idx) => (
          <span
            key={idx}
            className={ch === ':' ? 'inline-block w-[0.35em] text-center' : 'inline-block w-[0.65em] text-center'}
          >
            {ch}
          </span>
        ))}
      </span>
    </>
  );
}

export function SpeakingCoach() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeSlug = searchParams.get('prompt')?.trim() || '';
  const { user, ready } = useProgress();
  const access = useContentAccess(user?.id);
  const { preferences } = usePreferences();
  const showLogin = useAuthModal();
  const promptPremium = usePremiumPrompt();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);

  usePageTitle(t('Luyện nói TOEIC', 'TOEIC Speaking Practice'));

  const [filter, setFilter] = useState<SpeakingTaskType | 'ALL'>('ALL');
  const [prompts, setPrompts] = useState<SpeakingPromptSummary[]>([]);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [promptsLoading, setPromptsLoading] = useState(true);
  const [promptsError, setPromptsError] = useState('');
  const [version, setVersion] = useState(0);

  const [promptDetail, setPromptDetail] = useState<SpeakingPromptDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [copiedImproved, setCopiedImproved] = useState(false);

  // Studio recording & timer state
  const [phase, setPhase] = useState<StudioPhase>('idle');
  const [countdown, setCountdown] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [micError, setMicError] = useState('');
  const [speechNotice, setSpeechNotice] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);

  // Grading & history state
  const pendingGrade = useRef<{input:string; id:string} | null>(null);
  const [useAi, setUseAi] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [activeAttempt, setActiveAttempt] = useState<SpeakingAttempt | null>(null);
  const [history, setHistory] = useState<SpeakingHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Refs for media & timers
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioUrlRef = useRef('');
  const prepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speakTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const generationRef = useRef(0);
  const finalTranscriptRef = useRef('');
  const selectedPromptRef = useRef<SpeakingPromptSummary | null>(null);
  const resultRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setSpeechSupported(getSpeechRecognitionCtor() !== null);
  }, []);

  const stopAllMediaAndTimers = useCallback((revokeAudio = false) => {
    if (prepTimerRef.current) {
      clearInterval(prepTimerRef.current);
      prepTimerRef.current = null;
    }
    if (speakTimerRef.current) {
      clearInterval(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop race
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setInterimTranscript('');
    if (revokeAudio && audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = '';
      setAudioUrl('');
    }
  }, []);

  useEffect(() => {
    return () => {
      generationRef.current++;
      stopAllMediaAndTimers(true);
    };
  }, [stopAllMediaAndTimers]);

  // Load full catalog once so filter tabs are instant and show accurate counts
  useEffect(() => {
    const controller = new AbortController();
    setPromptsLoading(true);
    setPromptsError('');
    loadSpeakingPrompts('ALL', controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        setPrompts(data.items);
        setAiAvailable(data.aiAvailable);
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setPromptsError(
            cause instanceof Error ? cause.message : t('Chưa tải được danh sách đề luyện nói.', 'Could not load speaking prompts.'),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPromptsLoading(false);
      });
    return () => controller.abort();
  }, [version]);

  // Load prompt detail whenever activeSlug changes
  useEffect(() => {
    generationRef.current++;
    stopAllMediaAndTimers(true);
    setPhase('idle');
    setCountdown(0);
    setElapsedSeconds(0);
    setTranscript('');
    finalTranscriptRef.current = '';
    setMicError('');
    setSpeechNotice('');
    setSubmitError('');
    setImageError(false);
    setShowTip(false);
    setCopiedImproved(false);

    if (!activeSlug) {
      setPromptDetail(null);
      setActiveAttempt(null);
      return;
    }

    setActiveAttempt(prev => (prev && prev.promptSlug === activeSlug ? prev : null));

    const controller = new AbortController();
    setDetailLoading(true);
    loadSpeakingPromptDetail(activeSlug, controller.signal)
      .then(detail => {
        if (!controller.signal.aborted) {
          setPromptDetail(detail);
          setAiAvailable(detail.aiAvailable);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setPromptDetail(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [activeSlug, stopAllMediaAndTimers]);

  // Load user's attempt history
  useEffect(() => {
    if (!ready || !user) {
      setHistory(null);
      setHistoryLoading(false);
      return;
    }
    const controller = new AbortController();
    setHistoryLoading(true);
    loadSpeakingHistory({ limit: 20, signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setHistory(data);
      })
      .catch(() => {
        // Silent; main studio remains usable
      })
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false);
      });
    return () => controller.abort();
  }, [ready, user?.id, version]);

  const activePrompt = useMemo(
    () => (activeSlug ? (promptDetail?.slug === activeSlug ? promptDetail : prompts.find(p => p.slug === activeSlug) ?? promptDetail) : null),
    [activeSlug, promptDetail, prompts],
  );
  selectedPromptRef.current = activePrompt;

  const taskTabs = useMemo(() => {
    const counts = new Map<SpeakingTaskType, number>();
    for (const item of prompts) counts.set(item.taskType, (counts.get(item.taskType) ?? 0) + 1);
    return TASK_ORDER.filter(type => counts.has(type)).map(type => ({ type, count: counts.get(type)! }));
  }, [prompts]);

  const filteredPrompts = useMemo(
    () => (filter === 'ALL' ? prompts : prompts.filter(item => item.taskType === filter)),
    [prompts, filter],
  );

  const bestBySlug = useMemo(() => {
    const map = new Map<string, { bestScore: number; cefr: string }>();
    for (const item of history?.items ?? []) {
      const prev = map.get(item.promptSlug);
      if (!prev || item.overallScore > prev.bestScore) {
        map.set(item.promptSlug, { bestScore: item.overallScore, cefr: item.cefrLevel });
      }
    }
    return map;
  }, [history]);

  const openPrompt = useCallback(
    (slug: string, attempt: SpeakingAttempt | null = null) => {
      setActiveAttempt(attempt);
      router.push('/luyen-noi/?prompt=' + encodeURIComponent(slug));
    },
    [router],
  );

  const closePrompt = useCallback(() => {
    stopAllMediaAndTimers(true);
    setActiveAttempt(null);
    router.push('/luyen-noi/');
  }, [router, stopAllMediaAndTimers]);

  const startRecordingNow = useCallback(async () => {
    const currentPrompt = selectedPromptRef.current;
    if (!currentPrompt) return;

    const requestGen = ++generationRef.current;
    stopAllMediaAndTimers(true);
    setMicError('');
    setSpeechNotice('');
    setSubmitError('');
    setElapsedSeconds(0);
    setCountdown(currentPrompt.speakSeconds);
    finalTranscriptRef.current = transcript.trim();

    const hasMedia =
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined';
    if (!hasMedia) {
      setMicError(
        en
          ? 'Microphone recording requires Chrome/Edge over HTTPS or localhost. You can still type or paste your spoken response below.'
          : 'Ghi âm micro cần trình duyệt Chrome/Edge qua HTTPS hoặc localhost. Bạn vẫn có thể nhập nội dung nói bên dưới để chấm điểm.',
      );
      setPhase('ready');
      return;
    }

    setPhase('requesting');
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (requestGen !== generationRef.current) {
        audioStream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = audioStream;
      const recorder = new MediaRecorder(audioStream);
      mediaRecorderRef.current = recorder;
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = event => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => {
        if (requestGen !== generationRef.current) return;
        stopAllMediaAndTimers(false);
        setMicError(en ? 'Recording interrupted. Please try again.' : 'Ghi âm bị gián đoạn. Hãy thử lại.');
        setPhase('ready');
      };
      recorder.onstop = () => {
        if (requestGen !== generationRef.current) return;
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        audioUrlRef.current = blob.size ? URL.createObjectURL(blob) : '';
        setAudioUrl(audioUrlRef.current);
        setPhase('ready');
      };

      recorder.start();
      setPhase('recording');

      const SpeechCtor = getSpeechRecognitionCtor();
      if (SpeechCtor) {
        try {
          const recognition = new SpeechCtor();
          recognition.lang = 'en-US';
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = event => {
            if (requestGen !== generationRef.current) return;
            let finalPart = finalTranscriptRef.current;
            let interimPart = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const res = event.results[i];
              const chunk = res[0]?.transcript?.trim() ?? '';
              if (!chunk) continue;
              if (res.isFinal) {
                finalPart = finalPart ? `${finalPart} ${chunk}` : chunk;
              } else {
                interimPart = interimPart ? `${interimPart} ${chunk}` : chunk;
              }
            }
            finalTranscriptRef.current = finalPart;
            setTranscript(finalPart);
            setInterimTranscript(interimPart);
          };
          recognition.onerror = event => {
            if (requestGen !== generationRef.current) return;
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
              setSpeechNotice(
                en
                  ? 'Live speech-to-text was blocked. Edit the transcript manually after stopping.'
                  : 'Nhận diện giọng nói trực tiếp chưa được cấp quyền. Bạn có thể tự chỉnh bản ghi chữ sau khi dừng.',
              );
            }
          };
          recognition.start();
          recognitionRef.current = recognition;
        } catch {
          setSpeechNotice(
            en
              ? 'Live speech-to-text is unavailable in this browser. Type or refine your transcript below.'
              : 'Trình duyệt không hỗ trợ chuyển giọng nói thành chữ trực tiếp. Bạn có thể nhập hoặc chỉnh bản ghi bên dưới.',
          );
        }
      } else {
        setSpeechNotice(
          en
            ? 'Your audio is recording. This browser does not support automatic speech-to-text, so type your spoken response below to grade.'
            : 'Đang thu âm giọng của bạn. Trình duyệt này chưa hỗ trợ tự chuyển giọng nói thành chữ — hãy nhập nội dung nói bên dưới để chấm điểm.',
        );
      }

      const maxSpeak = currentPrompt.speakSeconds;
      let elapsed = 0;
      speakTimerRef.current = setInterval(() => {
        elapsed += 1;
        setElapsedSeconds(elapsed);
        setCountdown(Math.max(0, maxSpeak - elapsed));
        if (elapsed >= maxSpeak) {
          stopAllMediaAndTimers(false);
        }
      }, 1000);
    } catch (cause) {
      streamRef.current?.getTracks().forEach(track => track.stop());
      if (requestGen !== generationRef.current) return;
      setPhase('idle');
      setMicError(
        cause instanceof DOMException && cause.name === 'NotAllowedError'
          ? en
            ? 'Microphone permission was denied. Allow mic access or type your response manually below.'
            : 'Chưa được cấp quyền micro. Hãy bật quyền micro hoặc nhập trực tiếp nội dung nói bên dưới.'
          : en
            ? 'Could not open microphone. Check your audio device or type your response manually below.'
            : 'Chưa mở được micro. Hãy kiểm tra thiết bị hoặc nhập trực tiếp nội dung nói bên dưới.',
      );
    }
  }, [en, stopAllMediaAndTimers, transcript]);

  function startPrepTimer() {
    if (!activePrompt) return;
    const requestGen = ++generationRef.current;
    stopAllMediaAndTimers(true);
    setMicError('');
    setSpeechNotice('');
    setSubmitError('');
    setElapsedSeconds(0);
    setPhase('prep');
    let remaining = activePrompt.prepSeconds;
    setCountdown(remaining);
    prepTimerRef.current = setInterval(() => {
      if (requestGen !== generationRef.current) return;
      remaining -= 1;
      setCountdown(Math.max(0, remaining));
      if (remaining <= 0) {
        if (prepTimerRef.current) {
          clearInterval(prepTimerRef.current);
          prepTimerRef.current = null;
        }
        void startRecordingNow();
      }
    }, 1000);
  }

  function handleStop() {
    stopAllMediaAndTimers(false);
    setPhase(prev => (prev === 'prep' ? 'idle' : 'ready'));
  }

  function handleReset() {
    generationRef.current++;
    stopAllMediaAndTimers(true);
    setPhase('idle');
    setCountdown(0);
    setElapsedSeconds(0);
    setTranscript('');
    finalTranscriptRef.current = '';
    setMicError('');
    setSpeechNotice('');
    setSubmitError('');
  }

  async function handleSubmit() {
    if (!activePrompt || submitting) return;
    if (!user) {
      showLogin();
      return;
    }
    const combinedTranscript = [transcript.trim(), interimTranscript.trim()].filter(Boolean).join(' ').trim();
    if (!combinedTranscript) {
      setSubmitError(
        t(
          'Hãy thu âm hoặc nhập câu trả lời tiếng Anh trước khi chấm điểm.',
          'Please record or type your English response before grading.',
        ),
      );
      return;
    }
    if (phase === 'recording' || phase === 'prep') {
      stopAllMediaAndTimers(false);
      setPhase('ready');
    }
    const words = countTranscriptWords(combinedTranscript);
    const inferredDuration = elapsedSeconds > 0 ? elapsedSeconds : Math.min(300, Math.max(5, Math.round((words / 110) * 60)));

    setSubmitting(true);
    setSubmitError('');
    try {
      const input = JSON.stringify([user?.id,activePrompt.slug,combinedTranscript,inferredDuration,useAi]);
      if (pendingGrade.current?.input !== input) pendingGrade.current = {input,id:crypto.randomUUID()};
      const graded = await submitSpeakingAttempt(activePrompt.slug, {
        requestId: pendingGrade.current.id,
        useAi,
        transcript: combinedTranscript,
        durationSeconds: Math.min(300, Math.max(1, inferredDuration)),
      });
      pendingGrade.current = null;
      setActiveAttempt(graded);
      setVersion(v => v + 1);
      window.requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (cause) {
      setSubmitError(
        cause instanceof Error ? cause.message : t('Chưa thể chấm bài nói lúc này. Hãy thử lại.', 'Could not grade speaking attempt.'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function copyImprovedSample(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedImproved(true);
      window.setTimeout(() => setCopiedImproved(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  const combinedText = [transcript, interimTranscript].filter(Boolean).join(transcript && interimTranscript ? ' ' : '');
  const wordCount = countTranscriptWords(combinedText);
  const liveWpm = elapsedSeconds >= 3 ? Math.round((wordCount / elapsedSeconds) * 60) : null;

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(iso));

  // ---------------------------------------------------------------------------
  // MODE 2: FOCUSED SPEAKING STUDIO (/luyen-noi/?prompt=<slug>)
  // ---------------------------------------------------------------------------
  if (activeSlug) {
    const currentIndex = prompts.findIndex(item => item.slug === activeSlug);
    const nextPrompt = currentIndex >= 0 ? [...prompts.slice(currentIndex+1), ...prompts.slice(0,currentIndex)].find(p=>!access.locked(p.id)) : null;

    const timerDisplay =
      phase === 'prep'
        ? formatClock(countdown)
        : phase === 'recording'
          ? formatClock(countdown)
          : activePrompt
            ? formatClock(activePrompt.speakSeconds)
            : '00:45';

    const timerTone =
      phase === 'recording'
        ? 'border-danger/50 bg-danger/10 text-danger'
        : phase === 'prep'
          ? 'border-link/45 bg-accent/55 text-link'
          : 'border-edge/25 bg-surface text-ink';

    const phaseLabel =
      phase === 'prep'
        ? t('Đang chuẩn bị', 'Preparing')
        : phase === 'recording'
          ? t('Đang ghi âm', 'Recording')
          : phase === 'requesting'
            ? t('Đang mở micro…', 'Opening mic…')
            : phase === 'ready' || wordCount > 0
              ? t('Sẵn sàng chấm', 'Ready to grade')
              : t('Sẵn sàng', 'Ready');

    const promptMeta = activePrompt ? TASK_META[activePrompt.taskType] : null;

    return (
      <PageContainer variant="wide" className="grid gap-4 py-2 sm:py-3">
        {/* Top Studio Command Bar (100% aligned with Writing Studio) */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={closePrompt}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-edge/25 bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-edge/55 hover:bg-surface-muted/50"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{t('Danh sách', 'Catalog')}</span>
            </button>
            <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-line sm:block" />
            <div className="grid min-w-0 gap-0.5">
              {activePrompt && promptMeta && (
                <span className="truncate text-[11px] font-bold uppercase tracking-[0.06em] leading-none text-link">
                  {promptMeta.partCode} · {speakingTaskLabel(activePrompt.taskType, en)}
                </span>
              )}
              <h1 className="m-0 truncate font-[family-name:var(--app-font-ui)] text-[1.02rem] font-bold leading-tight text-ink sm:text-[1.1rem]">
                <SpeakingIcon /> {activePrompt?.title ?? t('Đang tải bài luyện nói…', 'Loading speaking prompt…')}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              role="timer"
              aria-label={t('Thời gian nói', 'Speaking timer')}
              className={cx(
                'inline-flex h-9 min-w-[5.75rem] shrink-0 items-center justify-center gap-1.5 rounded-[10px] border px-3 text-xs font-bold tabular-nums',
                timerTone,
              )}
            >
              <Clock3 size={14} className="shrink-0" aria-hidden="true" />
              <FixedDigits value={timerDisplay} />
            </span>
            {nextPrompt && (
              <button
                type="button"
                onClick={() => openPrompt(nextPrompt.slug)}
                className="hidden h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-edge/25 bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-edge/55 hover:bg-surface-muted/50 sm:inline-flex"
              >
                <span>{t('Bài tiếp', 'Next task')}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        <StableContent pending={detailLoading && !activePrompt}>
          {!activePrompt ? (
            promptsLoading || detailLoading ? (
              <ListSkeleton kind="cards" count={2} />
            ) : (
              <Card padding="lg" className="mx-auto grid max-w-lg justify-items-center gap-3 text-center">
                <p className="m-0 text-ui text-ink-muted">
                  {t('Không tìm thấy bài luyện nói này.', 'This speaking prompt could not be found.')}
                </p>
                <Button variant="primary" size="sm" onClick={closePrompt}>
                  {t('Về danh sách bài nói', 'Back to speaking list')}
                </Button>
              </Card>
            )
          ) : (
            <div className="grid gap-5">
              {/* 2-Column Split Studio: Prompt on Left, Sticky Recorder on Right */}
              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(21rem,26.5rem)]">
                {/* LEFT COLUMN: Reading Prompt + Optional Collapsible Helpers */}
                <div className="grid min-w-0 content-start gap-4">
                  <section className="grid gap-4 rounded-[16px] border-2 border-edge bg-surface p-4 shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)] sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.07em] text-ink-muted">
                        <BookOpen size={14} aria-hidden="true" />
                        {t('Nội dung đề bài', 'Task prompt')}
                      </h2>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border border-line bg-surface-muted/70 px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                          {speakingDifficultyLabel(activePrompt.difficulty, en)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-muted/70 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-muted">
                          <Timer size={11} aria-hidden="true" />
                          {t(
                            `Chuẩn bị ${activePrompt.prepSeconds}s · Nói ${activePrompt.speakSeconds}s`,
                            `Prep ${activePrompt.prepSeconds}s · Speak ${activePrompt.speakSeconds}s`,
                          )}
                        </span>
                      </div>
                    </div>

                    {activePrompt.imageUrl && !imageError && (
                      <div className="overflow-hidden rounded-xl border border-line bg-surface-muted/50">
                        <img
                          src={activePrompt.imageUrl}
                          alt={activePrompt.title}
                          className="max-h-72 w-full object-cover"
                          onError={() => setImageError(true)}
                        />
                      </div>
                    )}

                    {/* Clean high-contrast prompt text box */}
                    <div className="grid gap-2.5 rounded-xl border border-line bg-surface-muted/40 p-4 sm:p-5">
                      <p lang="en" className="m-0 text-[1.03rem] font-medium leading-[1.78] text-ink">
                        {activePrompt.promptText}
                      </p>
                      {activePrompt.promptTextVi && (
                        <p className="m-0 border-t border-line/70 pt-2.5 text-[0.86rem] leading-relaxed text-ink-muted">
                          {activePrompt.promptTextVi}
                        </p>
                      )}
                    </div>

                    {activePrompt.keyVocabulary.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-[11.5px] font-semibold text-ink-muted">
                          {t('Từ khóa nên nhấn:', 'Key words:')}
                        </span>
                        {activePrompt.keyVocabulary.map(word => (
                          <span
                            key={word}
                            className="rounded-full border border-line bg-surface-muted/65 px-2.5 py-0.5 text-xs font-medium text-ink"
                          >
                            {word}
                          </span>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Collapsible Pronunciation Tip (collapsed by default) */}
                  {activePrompt.tipVi && (
                    <section className="overflow-hidden rounded-[16px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)]">
                      <button
                        type="button"
                        aria-expanded={showTip}
                        onClick={() => setShowTip(v => !v)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 bg-transparent px-4 py-3.5 text-left transition-colors hover:bg-surface-muted/45 sm:px-5"
                      >
                        <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.07em] text-ink-muted">
                          <Lightbulb size={14} className="text-link" aria-hidden="true" />
                          {t('Mẹo phát âm & làm bài', 'Pronunciation & task tips')}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-ink-muted">
                          <span>{showTip ? t('Thu gọn', 'Hide') : t('Xem mẹo', 'Show tip')}</span>
                          <ChevronDown
                            size={15}
                            aria-hidden="true"
                            className={cx('transition-transform duration-150', showTip && 'rotate-180')}
                          />
                        </span>
                      </button>
                      <div
                        aria-hidden={!showTip}
                        inert={!showTip}
                        className={cx(
                          'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
                          showTip ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                        )}
                      >
                        <div className="min-h-0 overflow-hidden">
                          <div className="border-t border-line px-4 pb-4 pt-3 text-ui leading-relaxed text-ink sm:px-5 sm:pb-5">
                            {activePrompt.tipVi}
                          </div>
                        </div>
                      </div>
                    </section>
                  )}
                </div>

                {/* RIGHT COLUMN: Recording & Grading Deck */}
                <aside className="min-w-0">
                  <section className="overflow-hidden rounded-[16px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)]">
                    {/* Deck Header */}
                    <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-muted/45 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-[0.07em] text-ink-muted">
                          {t('Phòng thu', 'Recorder')}
                        </span>
                        <span
                          className={cx(
                            'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold',
                            phase === 'recording'
                              ? 'border-danger/40 bg-danger/12 text-danger'
                              : phase === 'prep'
                                ? 'border-link/35 bg-accent/55 text-link'
                                : 'border-line bg-surface text-ink-muted',
                          )}
                        >
                          {phase === 'recording' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-danger animate-pulse" aria-hidden="true" />
                          )}
                          {phaseLabel}
                        </span>
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-ink-muted">
                        {wordCount} {t('từ', 'words')}
                        {liveWpm != null && ` · ${liveWpm} WPM`}
                      </span>
                    </div>

                    {/* Deck Body */}
                    <div className="grid gap-4 p-4">
                      {/* Live Countdown Progress Bar (visible during prep or recording) */}
                      {(phase === 'prep' || phase === 'recording') && (
                        <div
                          role="status"
                          className={cx(
                            'grid gap-2 rounded-xl border p-3',
                            phase === 'recording'
                              ? 'border-danger/35 bg-danger/8'
                              : 'border-link/30 bg-accent/35',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span className={phase === 'recording' ? 'text-danger' : 'text-link'}>
                              {phase === 'prep'
                                ? t('Thời gian chuẩn bị', 'Prep countdown')
                                : t('Đang thu âm giọng của bạn', 'Recording your voice')}
                            </span>
                            <span className="tabular-nums text-ink">
                              <FixedDigits value={formatClock(countdown)} />
                            </span>
                          </div>
                          <ProgressBar
                            value={
                              phase === 'prep'
                                ? activePrompt.prepSeconds - countdown
                                : elapsedSeconds
                            }
                            max={
                              phase === 'prep'
                                ? Math.max(1, activePrompt.prepSeconds)
                                : Math.max(1, activePrompt.speakSeconds)
                            }
                            aria-label={phase === 'prep' ? t('Tiến độ chuẩn bị', 'Prep progress') : t('Tiến độ ghi âm', 'Recording progress')}
                          />
                        </div>
                      )}

                      {/* Primary Recorder Actions */}
                      <div className="flex flex-wrap items-center gap-2">
                        {phase === 'prep' ? (
                          <>
                            <Button
                              variant="primary"
                              className="flex-1"
                              onClick={() => void startRecordingNow()}
                            >
                              <Mic size={16} aria-hidden="true" />
                              {t('Bắt đầu nói ngay', 'Start speaking now')}
                            </Button>
                            <Button variant="secondary" onClick={handleStop}>
                              <Square size={15} aria-hidden="true" />
                              {t('Hủy', 'Cancel')}
                            </Button>
                          </>
                        ) : phase === 'recording' ? (
                          <Button variant="danger" className="w-full" onClick={handleStop}>
                            <Square size={15} aria-hidden="true" />
                            <span>{t('Dừng ghi âm', 'Stop recording')}</span>
                            <span className="opacity-85 tabular-nums">
                              · <FixedDigits value={formatClock(elapsedSeconds)} />
                            </span>
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="primary"
                              className="flex-1"
                              disabled={phase === 'requesting'}
                              onClick={() => void startRecordingNow()}
                            >
                              <Mic size={16} aria-hidden="true" />
                              {phase === 'requesting'
                                ? t('Đang mở micro…', 'Opening mic…')
                                : phase === 'ready' || audioUrl
                                  ? t('Ghi âm lại', 'Record again')
                                  : t('Ghi âm ngay', 'Record now')}
                            </Button>
                            <Button
                              variant="secondary"
                              disabled={phase === 'requesting'}
                              onClick={startPrepTimer}
                            >
                              <Timer size={15} aria-hidden="true" />
                              {t(`Chuẩn bị ${activePrompt.prepSeconds}s`, `Prep ${activePrompt.prepSeconds}s`)}
                            </Button>
                            {(transcript || audioUrl) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={t('Xóa bản ghi hiện tại', 'Clear current take')}
                                title={t('Làm mới', 'Clear')}
                                onClick={handleReset}
                              >
                                <RotateCcw size={15} aria-hidden="true" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>

                      {micError && (
                        <p
                          role="alert"
                          className="m-0 flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/8 px-3 py-2.5 text-xs leading-relaxed text-danger"
                        >
                          <MicOff size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                          <span>{micError}</span>
                        </p>
                      )}

                      {speechNotice && (
                        <p
                          role="status"
                          className="m-0 rounded-xl border border-line bg-surface-muted/60 px-3 py-2 text-xs leading-relaxed text-ink-muted"
                        >
                          {speechNotice}
                        </p>
                      )}

                      {audioUrl && (
                        <div className="grid gap-1.5 rounded-xl border border-line bg-surface-muted/45 p-3">
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-muted">
                            <span className="tom-speaker tom-speaker-small" aria-hidden="true" />
                            {t('Nghe lại bản ghi âm', 'Play back your recording')}
                          </span>
                          <audio
                            controls
                            src={audioUrl}
                            className="h-9 w-full"
                            aria-label={t('Bản ghi âm của bạn', 'Your recording')}
                          />
                        </div>
                      )}

                      {/* Clean Editable Transcript Box */}
                      <div className="grid gap-1.5 border-t border-line/70 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="speaking-transcript-input"
                            className="text-xs font-bold text-ink"
                          >
                            {t('Bản ghi lời nói', 'Spoken transcript')}
                          </label>
                          <span className="text-[11px] text-ink-muted">
                            {speechSupported
                              ? t('Tự nhận diện · Chỉnh sửa được', 'Auto-captured · Editable')
                              : t('Nhập nội dung đã nói', 'Type what you spoke')}
                          </span>
                        </div>
                        <textarea
                          id="speaking-transcript-input"
                          rows={5}
                          maxLength={6000}
                          value={combinedText}
                          onChange={event => {
                            setInterimTranscript('');
                            finalTranscriptRef.current = event.target.value;
                            setTranscript(event.target.value);
                          }}
                          placeholder={t(
                            'Bấm "Ghi âm ngay" rồi đọc/nói tiếng Anh, hoặc nhập câu trả lời của bạn tại đây…',
                            'Click "Record now" and speak in English, or type your response here…',
                          )}
                          className="w-full resize-y rounded-xl border border-line bg-surface-muted/25 p-3 font-inherit text-[0.9rem] leading-relaxed text-ink transition-[border-color,background-color,box-shadow] duration-150 placeholder:font-inherit placeholder:text-ink-muted/75 focus:border-edge focus:bg-surface focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--app-edge)_10%,transparent)] focus:outline-none focus-visible:outline-none"
                        />
                      </div>

                      {submitError && (
                        <p role="alert" className="m-0 text-xs font-medium text-danger">
                          {submitError}
                        </p>
                      )}
                    </div>

                    {user && aiAvailable && <TurnHint en={en} revision={activeAttempt?.id}/>}
                    {user && aiAvailable && <label className="flex items-center gap-2 text-caption">
              <input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)}/>
              {t('Chấm AI khi có thể · 1 lượt. Bỏ chọn để chấm cơ bản miễn phí.', 'Use AI if available · 1 turn. Uncheck for free basic grading.')}
            </label>}
                    <div className="grid gap-2 border-t border-line bg-surface-muted/35 px-4 py-3">
                      {!ready ? (
                        <span className="text-center text-xs text-ink-muted">
                          {t('Đang kiểm tra tài khoản…', 'Checking account…')}
                        </span>
                      ) : user ? (
                        <Button
                          variant="primary"
                          className="w-full"
                          disabled={submitting || wordCount === 0}
                          busy={submitting}
                          onClick={() => void handleSubmit()}
                        >
                          <Send size={15} aria-hidden="true" />
                          {submitting
                            ? t('AI đang chấm điểm & phân tích…', 'Grading your speech…')
                            : t('Chấm điểm TOEIC Speaking (0–200)', 'Grade TOEIC Speaking (0–200)')}
                        </Button>
                      ) : (
                        <Button variant="primary" className="w-full" onClick={showLogin}>
                          {t('Đăng nhập để chấm điểm AI', 'Sign in to get AI score')}
                        </Button>
                      )}
                      <span className="text-center text-[11px] text-ink-muted">
                        {t('Bản ghi âm chỉ lưu cục bộ trên thiết bị của bạn.', 'Audio stays locally on your device.')}
                      </span>
                    </div>
                  </section>
                </aside>
              </div>

              {/* Graded Result Card (Full Width Below Studio) */}
              {activeAttempt && (
                <section
                  ref={resultRef}
                  aria-labelledby="speaking-result-heading"
                  className="grid gap-5 rounded-[16px] border-2 border-edge bg-surface p-5 shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)] sm:p-6"
                >
                  <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
                    <div className="grid gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent" size="md">
                          <Award size={14} aria-hidden="true" />
                          CEFR {activeAttempt.cefrLevel}
                        </Badge>
                        <Badge tone={activeAttempt.gradingMode === 'ai' ? 'success' : 'neutral'} size="md">
                          {activeAttempt.gradingMode === 'ai' ? 'AI Coach' : 'Heuristic Rubric'}
                        </Badge>
                        <span className="rounded-md border border-line bg-surface-muted/70 px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-muted">
                          {activeAttempt.wordsPerMinute} WPM · {activeAttempt.durationSeconds}s
                        </span>
                      </div>
                      <h2 id="speaking-result-heading" className="m-0 font-[family-name:var(--app-font-ui)] text-lg font-bold text-ink">
                        {t('Kết quả chấm điểm', 'Grading result')} · {activeAttempt.promptTitle}
                      </h2>
                      <p className="m-0 text-xs text-ink-muted">{formatDate(activeAttempt.createdAt)}</p>
                    </div>
                    <div className="rounded-xl border-2 border-edge bg-surface-muted/45 px-5 py-3 text-center">
                      <p className="m-0 text-[11px] font-bold uppercase tracking-[0.06em] text-ink-muted">
                        TOEIC Speaking
                      </p>
                      <p className="m-0 mt-0.5 text-[2.15rem] font-extrabold leading-none tabular-nums text-link">
                        {activeAttempt.overallScore}
                        <span className="text-sm font-semibold text-ink-muted">/200</span>
                      </p>
                    </div>
                  </header>

                  {/* 4 Rubric Sub-scores */}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: t('Phát âm', 'Pronunciation'), value: activeAttempt.pronunciationScore },
                      { label: t('Ngữ pháp', 'Grammar'), value: activeAttempt.grammarScore },
                      { label: t('Từ vựng', 'Vocabulary'), value: activeAttempt.vocabularyScore },
                      { label: t('Mạch lạc', 'Coherence'), value: activeAttempt.coherenceScore },
                    ].map(metric => (
                      <div key={metric.label} className="grid gap-2 rounded-xl border border-line bg-surface-muted/35 p-3.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-ink">{metric.label}</span>
                          <strong className="text-sm tabular-nums text-ink">{metric.value}/100</strong>
                        </div>
                        <ProgressBar value={metric.value} max={100} aria-label={metric.label} />
                      </div>
                    ))}
                  </div>

                  {/* Coach Feedback */}
                  <div className="rounded-xl border border-line bg-surface-muted/35 p-4">
                    <h3 className="mb-1.5 mt-0 font-[family-name:var(--app-font-ui)] text-sm font-bold text-ink">
                      {t('Nhận xét tổng quan', 'Coach feedback')}
                    </h3>
                    <p className="m-0 text-ui leading-relaxed text-ink">{activeAttempt.feedbackVi}</p>
                  </div>

                  {/* Strengths & Improvements */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[var(--app-answer-correct-edge)]/40 bg-[var(--app-answer-correct-bg)] p-4">
                      <h3 className="mb-2 mt-0 flex items-center gap-1.5 font-[family-name:var(--app-font-ui)] text-sm font-bold text-[var(--app-answer-correct-ink)]">
                        <CheckCircle2 size={16} aria-hidden="true" />
                        {t('Điểm mạnh', 'Strengths')}
                      </h3>
                      <ul className="m-0 grid list-disc gap-1.5 pl-5 text-ui text-ink">
                        {activeAttempt.strengthsVi.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-line bg-surface-muted/45 p-4">
                      <h3 className="mb-2 mt-0 flex items-center gap-1.5 font-[family-name:var(--app-font-ui)] text-sm font-bold text-ink">
                        <Lightbulb size={16} className="text-link" aria-hidden="true" />
                        {t('Cần cải thiện', 'Focus next')}
                      </h3>
                      <ul className="m-0 grid list-disc gap-1.5 pl-5 text-ui text-ink">
                        {activeAttempt.improvementsVi.map((imp, i) => (
                          <li key={i}>{imp}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Improved Native-like Sample */}
                  {activeAttempt.improvedSample && (
                    <div className="grid gap-2.5 rounded-xl border border-line bg-surface-muted/35 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="m-0 flex items-center gap-1.5 font-[family-name:var(--app-font-ui)] text-sm font-bold text-link">
                          <Sparkles size={15} aria-hidden="true" />
                          {t('Phiên bản nâng cấp tự nhiên hơn', 'Improved native-like version')}
                        </h3>
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => void copyImprovedSample(activeAttempt.improvedSample)}
                        >
                          {copiedImproved ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                          {copiedImproved ? t('Đã chép', 'Copied') : t('Chép câu mẫu', 'Copy sample')}
                        </Button>
                      </div>
                      <p lang="en" className="m-0 text-[0.95rem] leading-[1.72] text-ink">
                        {activeAttempt.improvedSample}
                      </p>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </StableContent>
      </PageContainer>
    );
  }

  // ---------------------------------------------------------------------------
  // MODE 1: CLEAN SPEAKING CATALOG (/luyen-noi/)
  // ---------------------------------------------------------------------------
  return (
    <PageContainer variant="compact" className="grid gap-5 py-4">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 text-caption font-semibold text-link">Speaking · 0–200</p>
          {aiAvailable && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-answer-correct-edge)]/35 bg-[var(--app-answer-correct-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-answer-correct-ink)]">
              <Sparkles size={11} aria-hidden="true" />
              {t('AI Coach sẵn sàng', 'AI Coach live')}
            </span>
          )}
        </div>
        <h1 className="mb-0 mt-1 flex items-center gap-3 text-page font-bold">
          <SpeakingIcon />
          {t('Luyện nói TOEIC', 'TOEIC Speaking')}
        </h1>
        <p className="mb-0 mt-2 text-ui text-ink-muted">
          {t(
            'Chọn một bài nói bên dưới để vào phòng thu tập trung với đồng hồ chuẩn bị, thu âm giọng nói và chấm điểm thang 0–200.',
            'Choose a speaking task below to open the focused recording studio with prep timers, voice capture, and 0–200 scoring.',
          )}
        </p>
      </header>

      {/* Compact personal stats (only shown when the learner has history) */}
      {user && history && history.summary.totalAttempts > 0 && (
        <section
          aria-label={t('Thống kê luyện nói của bạn', 'Your speaking stats')}
          className="grid gap-3 sm:grid-cols-3"
        >
          <Card padding="sm" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">{t('Số lượt đã luyện', 'Completed')}</span>
            <strong className="text-section font-bold tabular-nums">{history.summary.totalAttempts}</strong>
          </Card>
          <Card padding="sm" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">{t('Điểm trung bình', 'Average')}</span>
            <strong className="text-section font-bold tabular-nums">
              {history.summary.averageOverallScore}
              <span className="text-caption font-normal text-ink-muted">/200</span>
            </strong>
          </Card>
          <Card padding="sm" tone="tint" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">{t('Điểm cao nhất', 'Best score')}</span>
            <strong className="text-section font-bold text-link tabular-nums">
              {history.summary.bestOverallScore}
              <span className="text-caption font-normal text-ink-muted">/200</span>
            </strong>
          </Card>
        </section>
      )}

      {/* Filter Bar (matching Writing & Exam Catalogs) */}
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="m-0 text-section font-bold">{t('Chọn bài nói', 'Choose a task')}</h2>
            {filteredPrompts.length > 0 && (
              <span className="inline-flex min-h-6 items-center rounded-full border border-edge/20 bg-surface px-2.5 text-caption font-bold tabular-nums text-ink-muted">
                {filteredPrompts.length}
              </span>
            )}
          </div>
        </div>

        {taskTabs.length > 1 && (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label={t('Lọc theo dạng bài nói', 'Filter by speaking task')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'ALL'}
              onClick={() => setFilter('ALL')}
              className={cx(
                'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                filter === 'ALL'
                  ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                  : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink',
              )}
            >
              <span>{t('Tất cả dạng bài', 'All tasks')}</span>
              <span className="opacity-75 tabular-nums">{prompts.length}</span>
            </button>
            {taskTabs.map(({ type, count }) => (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={filter === type}
                onClick={() => setFilter(type)}
                className={cx(
                  'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                  filter === type
                    ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                    : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink',
                )}
              >
                <span>{speakingTaskLabel(type, en)}</span>
                <span className="opacity-75 tabular-nums">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2-Column Clean Catalog Grid */}
      <StableContent pending={promptsLoading && !promptsError}>
        {promptsLoading && prompts.length === 0 ? (
          <ListSkeleton kind="cards" count={4} label={t('Đang tải danh sách bài nói…', 'Loading speaking tasks…')} />
        ) : promptsError ? (
          <Card padding="lg" className="grid min-h-48 content-center justify-items-center gap-3 text-center">
            <p role="alert" className="m-0 text-danger">{promptsError}</p>
            <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button>
          </Card>
        ) : filteredPrompts.length === 0 ? (
          <Card className="grid min-h-48 content-center gap-2">
            <h3 className="m-0 text-learning font-bold">{t('Chưa có bài nói nào trong nhóm này', 'No tasks in this category yet')}</h3>
            <p className="m-0 text-ui text-ink-muted">{t('Hãy thử chọn dạng bài khác ở thanh lọc phía trên.', 'Try choosing another task type above.')}</p>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filteredPrompts.map(item => {
              const { tone, partCode } = TASK_META[item.taskType];
              const best = bestBySlug.get(item.slug);
              return (
                <article key={item.id} className="notebook-card-hit">
                  <Card
                    padding="none"
                    data-tone={tone}
                    className="practice-catalog-card notebook-card flex h-full flex-col overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-label={(access.locked(item.id) ? 'Premium' : t('Luyện nói', 'Practice')) + ' ' + item.title}
                      onClick={() => access.locked(item.id) ? promptPremium('speaking', item.title, undefined, { contentId: item.id, onUnlocked: () => openPrompt(item.slug) }) : openPrompt(item.slug)}
                      className="absolute inset-0 z-10 cursor-pointer rounded-card border-0 bg-transparent p-0 focus-visible:outline-none"
                    />
                    <div className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="practice-catalog-badge inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold">
                          {speakingTaskLabel(item.taskType, en)}
                        </span>
                        <div className="ms-auto flex items-center gap-2">{access.locked(item.id) && <PremiumMark />}<span className="rounded-md border border-edge/16 bg-surface-muted/75 px-2 py-0.5 font-mono text-[11px] font-bold text-ink-muted">
                          {partCode}
                        </span></div>
                      </div>

                      <div className="grid gap-1">
                        <h3 className="m-0 text-[1.05rem] font-bold leading-snug text-ink">
                          <span className="notebook-card-mark">{item.title}</span>
                        </h3>
                        <p className="m-0 text-caption text-ink-muted">{item.titleVi}</p>
                      </div>

                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-edge/15 bg-surface-muted/65 px-2.5 py-1 text-caption font-semibold tabular-nums text-ink">
                          <Clock3 size={13} aria-hidden="true" className="text-ink-muted" />
                          {t(`Chuẩn bị ${item.prepSeconds}s · Nói ${item.speakSeconds}s`, `Prep ${item.prepSeconds}s · Speak ${item.speakSeconds}s`)}
                        </span>
                        <span className="inline-flex items-center rounded-md border border-edge/15 bg-surface-muted/65 px-2.5 py-1 text-caption font-semibold text-ink-muted">
                          {speakingDifficultyLabel(item.difficulty, en)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-line/80 bg-surface-muted/35 px-4 py-3 sm:px-5">
                      {best ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold tabular-nums text-[var(--app-answer-correct-ink)]">
                          <Trophy size={14} aria-hidden="true" />
                          {t('Cao nhất:', 'Best:')} {best.bestScore}/200 · {best.cefr}
                        </span>
                      ) : (
                        <span className="text-xs text-ink-muted">{t('Chưa luyện', 'Not tried yet')}</span>
                      )}
                      <span aria-hidden="true" className={cx(
                        buttonBaseClass, buttonVariants.primary, buttonSizes.sm,
                        'practice-catalog-cta pointer-events-none',
                      )}>
                        <span>{t('Luyện nói', 'Practice')}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </span>
                    </div>
                  </Card>
                </article>
              );
            })}
          </div>
        )}
      </StableContent>

      {/* Recent Speaking History (shown cleanly at bottom only when user has attempts) */}
      {user && (historyLoading || (history && history.items.length > 0)) && (
        <section aria-labelledby="speaking-history-heading" className="grid gap-3 pt-2">
          <h2 id="speaking-history-heading" className="m-0 text-section font-bold">
            {t('Lịch sử luyện nói gần đây', 'Recent speaking history')}
          </h2>
          {historyLoading && !history ? (
            <p role="status" className="m-0 text-ui text-ink-muted">
              {t('Đang tải lịch sử…', 'Loading history…')}
            </p>
          ) : history && history.items.length > 0 ? (
            <div className="overflow-hidden rounded-[16px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)]">
              {history.items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openPrompt(item.promptSlug, item)}
                  className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 border-0 border-b border-line bg-transparent px-4 py-3.5 text-left font-inherit text-ink transition-colors last:border-0 hover:bg-accent/25"
                >
                  <div className="min-w-0">
                    <p className="m-0 font-bold">{item.promptTitle}</p>
                    <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                      {speakingTaskLabel(item.taskType, en)} · {item.wordsPerMinute} WPM · {formatDate(item.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="accent" size="sm">{item.cefrLevel}</Badge>
                    <strong className="text-learning font-bold tabular-nums text-link">
                      {item.overallScore}/200
                    </strong>
                  </div>
                </button>
              ))}
            </div>
          ) : null}
        </section>
      )}
    </PageContainer>
  );
}
