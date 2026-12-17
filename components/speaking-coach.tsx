'use client';

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Clock3,
  Lightbulb,
  Timer,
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
import { cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { usePremiumPrompt } from './premium-prompt';
import { useProgress } from './progress-provider';
import { SpeakingCatalog } from './speaking/speaking-catalog';
import { SpeakingRecorderDeck } from './speaking/speaking-recorder-deck';
import { SpeakingResultCard } from './speaking/speaking-result-card';
import {
  FixedDigits,
  formatClock,
  getSpeechRecognitionCtor,
  TASK_META,
  TASK_ORDER,
  type SpeechRecognitionLike,
  type StudioPhase,
} from './speaking/speaking-shared';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ListSkeleton } from './ui/loading-skeleton';
import { PageContainer } from './ui/page-container';
import { SpeakingIcon } from './ui/page-icons';
import { StableContent } from './ui/stable-content';
import { usePageTitle } from './ui-text';
import { useContentAccess } from './use-content-access';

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
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [historyVersion, setHistoryVersion] = useState(0);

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
  const pendingGrade = useRef<{ input: string; id: string } | null>(null);
  const [useAi, setUseAi] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [activeAttempt, setActiveAttempt] = useState<SpeakingAttempt | null>(null);
  const [history, setHistory] = useState<SpeakingHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Refs for media, timers, and in-flight requests
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioUrlRef = useRef('');
  const prepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speakTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submitControllerRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const finalTranscriptRef = useRef('');
  const transcriptRef = useRef('');
  transcriptRef.current = transcript;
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
      submitControllerRef.current?.abort();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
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
            cause instanceof Error
              ? cause.message
              : t('Chưa tải được danh sách đề luyện nói.', 'Could not load speaking prompts.')
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPromptsLoading(false);
      });
    return () => controller.abort();
  }, [catalogVersion]);

  // Load prompt detail whenever activeSlug changes
  useEffect(() => {
    generationRef.current++;
    stopAllMediaAndTimers(true);
    submitControllerRef.current?.abort();
    submitControllerRef.current = null;
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setSubmitting(false);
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

  // Load user's attempt history (only refetched on account change or new submission, NOT catalog refetch)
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
  }, [ready, user?.id, historyVersion]);

  const activePrompt = useMemo(
    () =>
      activeSlug
        ? promptDetail?.slug === activeSlug
          ? promptDetail
          : (prompts.find(p => p.slug === activeSlug) ?? promptDetail)
        : null,
    [activeSlug, promptDetail, prompts]
  );
  selectedPromptRef.current = activePrompt;

  const taskTabs = useMemo(() => {
    const counts = new Map<SpeakingTaskType, number>();
    for (const item of prompts) counts.set(item.taskType, (counts.get(item.taskType) ?? 0) + 1);
    return TASK_ORDER.filter(type => counts.has(type)).map(type => ({
      type,
      count: counts.get(type)!,
    }));
  }, [prompts]);

  const filteredPrompts = useMemo(
    () => (filter === 'ALL' ? prompts : prompts.filter(item => item.taskType === filter)),
    [prompts, filter]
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
    [router]
  );

  const closePrompt = useCallback(() => {
    stopAllMediaAndTimers(true);
    submitControllerRef.current?.abort();
    submitControllerRef.current = null;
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
    finalTranscriptRef.current = transcriptRef.current.trim();

    const hasMedia =
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined';
    if (!hasMedia) {
      setMicError(
        en
          ? 'Microphone recording requires Chrome/Edge over HTTPS or localhost. You can still type or paste your spoken response below.'
          : 'Ghi âm micro cần trình duyệt Chrome/Edge qua HTTPS hoặc localhost. Bạn vẫn có thể nhập nội dung nói bên dưới để chấm điểm.'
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
        setMicError(
          en ? 'Recording interrupted. Please try again.' : 'Ghi âm bị gián đoạn. Hãy thử lại.'
        );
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
                  : 'Nhận diện giọng nói trực tiếp chưa được cấp quyền. Bạn có thể tự chỉnh bản ghi chữ sau khi dừng.'
              );
            }
          };
          recognition.start();
          recognitionRef.current = recognition;
        } catch {
          setSpeechNotice(
            en
              ? 'Live speech-to-text is unavailable in this browser. Type or refine your transcript below.'
              : 'Trình duyệt không hỗ trợ chuyển giọng nói thành chữ trực tiếp. Bạn có thể nhập hoặc chỉnh bản ghi bên dưới.'
          );
        }
      } else {
        setSpeechNotice(
          en
            ? 'Your audio is recording. This browser does not support automatic speech-to-text, so type your spoken response below to grade.'
            : 'Đang thu âm giọng của bạn. Trình duyệt này chưa hỗ trợ tự chuyển giọng nói thành chữ — hãy nhập nội dung nói bên dưới để chấm điểm.'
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
            : 'Chưa mở được micro. Hãy kiểm tra thiết bị hoặc nhập trực tiếp nội dung nói bên dưới.'
      );
    }
  }, [en, stopAllMediaAndTimers]);

  const startRecordingRef = useRef(startRecordingNow);
  startRecordingRef.current = startRecordingNow;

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
        void startRecordingRef.current();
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
    submitControllerRef.current?.abort();
    submitControllerRef.current = null;
    setSubmitting(false);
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
    const combinedTranscript = [transcript.trim(), interimTranscript.trim()]
      .filter(Boolean)
      .join(' ')
      .trim();
    if (!combinedTranscript) {
      setSubmitError(
        t(
          'Hãy thu âm hoặc nhập câu trả lời tiếng Anh trước khi chấm điểm.',
          'Please record or type your English response before grading.'
        )
      );
      return;
    }
    if (phase === 'recording' || phase === 'prep') {
      stopAllMediaAndTimers(false);
      setPhase('ready');
    }
    const words = countTranscriptWords(combinedTranscript);
    const inferredDuration =
      elapsedSeconds > 0
        ? elapsedSeconds
        : Math.min(300, Math.max(5, Math.round((words / 110) * 60)));

    submitControllerRef.current?.abort();
    const controller = new AbortController();
    submitControllerRef.current = controller;

    setSubmitting(true);
    setSubmitError('');
    try {
      const input = JSON.stringify([
        user?.id,
        activePrompt.slug,
        combinedTranscript,
        inferredDuration,
        useAi,
      ]);
      if (pendingGrade.current?.input !== input)
        pendingGrade.current = { input, id: crypto.randomUUID() };
      const graded = await submitSpeakingAttempt(
        activePrompt.slug,
        {
          requestId: pendingGrade.current.id,
          useAi,
          transcript: combinedTranscript,
          durationSeconds: Math.min(300, Math.max(1, inferredDuration)),
        },
        controller.signal
      );
      if (controller.signal.aborted) return;
      pendingGrade.current = null;
      setActiveAttempt(graded);
      setHistoryVersion(v => v + 1);
      window.requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (cause) {
      if (controller.signal.aborted) return;
      setSubmitError(
        cause instanceof Error
          ? cause.message
          : t('Chưa thể chấm bài nói lúc này. Hãy thử lại.', 'Could not grade speaking attempt.')
      );
    } finally {
      if (submitControllerRef.current === controller) {
        submitControllerRef.current = null;
        setSubmitting(false);
      }
    }
  }

  async function copyImprovedSample(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedImproved(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedImproved(false);
      }, 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  const combinedText = [transcript, interimTranscript]
    .filter(Boolean)
    .join(transcript && interimTranscript ? ' ' : '');
  const wordCount = countTranscriptWords(combinedText);
  const liveWpm = elapsedSeconds >= 3 ? Math.round((wordCount / elapsedSeconds) * 60) : null;

  if (activeSlug) {
    const currentIndex = prompts.findIndex(item => item.slug === activeSlug);
    const nextPrompt =
      currentIndex >= 0
        ? [...prompts.slice(currentIndex + 1), ...prompts.slice(0, currentIndex)].find(
            p => !access.locked(p.id)
          )
        : null;

    const timerDisplay =
      phase === 'prep' || phase === 'recording'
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
                <span className="truncate text-[11px] font-bold uppercase leading-none tracking-[0.06em] text-link">
                  {promptMeta.partCode} · {speakingTaskLabel(activePrompt.taskType, en)}
                </span>
              )}
              <h1 className="m-0 truncate font-[family-name:var(--app-font-ui)] text-[1.02rem] font-bold leading-tight text-ink sm:text-[1.1rem]">
                <SpeakingIcon />{' '}
                {activePrompt?.title ?? t('Đang tải bài luyện nói…', 'Loading speaking prompt…')}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              role="timer"
              aria-label={t('Thời gian nói', 'Speaking timer')}
              className={cx(
                'inline-flex h-9 min-w-[5.75rem] shrink-0 items-center justify-center gap-1.5 rounded-[10px] border px-3 text-xs font-bold tabular-nums',
                timerTone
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
              <Card
                padding="lg"
                className="mx-auto grid max-w-lg justify-items-center gap-3 text-center"
              >
                <p className="m-0 text-ui text-ink-muted">
                  {t(
                    'Không tìm thấy bài luyện nói này.',
                    'This speaking prompt could not be found.'
                  )}
                </p>
                <Button variant="primary" size="sm" onClick={closePrompt}>
                  {t('Về danh sách bài nói', 'Back to speaking list')}
                </Button>
              </Card>
            )
          ) : (
            <div className="grid gap-5">
              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(21rem,26.5rem)]">
                {/* LEFT COLUMN: Prompt & Tips */}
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
                            `Prep ${activePrompt.prepSeconds}s · Speak ${activePrompt.speakSeconds}s`
                          )}
                        </span>
                      </div>
                    </div>

                    {activePrompt.imageUrl && !imageError && (
                      <div className="overflow-hidden rounded-xl border border-line bg-surface-muted/50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activePrompt.imageUrl}
                          alt={activePrompt.title}
                          className="max-h-72 w-full object-cover"
                          onError={() => setImageError(true)}
                        />
                      </div>
                    )}

                    <div className="grid gap-2.5 rounded-xl border border-line bg-surface-muted/40 p-4 sm:p-5">
                      <p
                        lang="en"
                        className="m-0 text-[1.03rem] font-medium leading-[1.78] text-ink"
                      >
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
                            className={cx(
                              'transition-transform duration-150',
                              showTip && 'rotate-180'
                            )}
                          />
                        </span>
                      </button>
                      <div
                        aria-hidden={!showTip}
                        inert={!showTip}
                        className={cx(
                          'grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none',
                          showTip ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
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
                <SpeakingRecorderDeck
                  prompt={activePrompt}
                  phase={phase}
                  phaseLabel={phaseLabel}
                  countdown={countdown}
                  elapsedSeconds={elapsedSeconds}
                  wordCount={wordCount}
                  liveWpm={liveWpm}
                  transcript={transcript}
                  combinedText={combinedText}
                  audioUrl={audioUrl}
                  micError={micError}
                  speechNotice={speechNotice}
                  speechSupported={speechSupported}
                  submitError={submitError}
                  submitting={submitting}
                  useAi={useAi}
                  aiAvailable={aiAvailable}
                  ready={ready}
                  signedIn={Boolean(user)}
                  activeAttempt={activeAttempt}
                  en={en}
                  onStartRecording={() => void startRecordingNow()}
                  onStartPrep={startPrepTimer}
                  onStop={handleStop}
                  onReset={handleReset}
                  onTranscriptChange={value => {
                    setInterimTranscript('');
                    finalTranscriptRef.current = value;
                    setTranscript(value);
                  }}
                  onUseAiChange={setUseAi}
                  onSubmit={() => void handleSubmit()}
                  onShowLogin={showLogin}
                />
              </div>

              {activeAttempt && (
                <SpeakingResultCard
                  attempt={activeAttempt}
                  en={en}
                  copiedImproved={copiedImproved}
                  onCopyImproved={text => void copyImprovedSample(text)}
                  sectionRef={resultRef}
                />
              )}
            </div>
          )}
        </StableContent>
      </PageContainer>
    );
  }

  return (
    <SpeakingCatalog
      en={en}
      aiAvailable={aiAvailable}
      signedIn={Boolean(user)}
      prompts={prompts}
      filteredPrompts={filteredPrompts}
      promptsLoading={promptsLoading}
      promptsError={promptsError}
      filter={filter}
      taskTabs={taskTabs}
      bestBySlug={bestBySlug}
      history={history}
      historyLoading={historyLoading}
      isLocked={access.locked}
      onFilterChange={setFilter}
      onRetryCatalog={() => setCatalogVersion(v => v + 1)}
      onSelectPrompt={item =>
        access.locked(item.id)
          ? promptPremium('speaking', item.title, undefined, {
              contentId: item.id,
              onUnlocked: () => openPrompt(item.slug),
            })
          : openPrompt(item.slug)
      }
      onOpenAttempt={item => openPrompt(item.promptSlug, item)}
    />
  );
}
