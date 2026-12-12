'use client';

import { StableContent } from './ui/stable-content';

import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Lightbulb,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Timer,
  Volume2,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import { useProgress } from './progress-provider';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { ListSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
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

const taskFilters: Array<SpeakingTaskType | 'ALL'> = [
  'ALL',
  'READ_ALOUD',
  'DESCRIBE_PICTURE',
  'RESPOND_QUESTIONS',
  'EXPRESS_OPINION',
];

type StudioPhase = 'idle' | 'prep' | 'requesting' | 'recording' | 'ready';

export function SpeakingCoach() {
  const searchParams = useSearchParams();
  const initialSlugParam = searchParams.get('prompt')?.trim() || '';
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const showLogin = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);

  usePageTitle(t('Luyện nói TOEIC AI', 'AI TOEIC Speaking Coach'));

  const [filter, setFilter] = useState<SpeakingTaskType | 'ALL'>('ALL');
  const [prompts, setPrompts] = useState<SpeakingPromptSummary[]>([]);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [promptsLoading, setPromptsLoading] = useState(true);
  const [promptsError, setPromptsError] = useState('');
  const [version, setVersion] = useState(0);

  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlugParam);
  const [promptDetail, setPromptDetail] = useState<SpeakingPromptDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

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

  // Load prompts
  useEffect(() => {
    const controller = new AbortController();
    setPromptsLoading(true);
    setPromptsError('');
    loadSpeakingPrompts(filter, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        setPrompts(data.items);
        setAiAvailable(data.aiAvailable);
        setSelectedSlug(prev => {
          if (prev && data.items.some(item => item.slug === prev)) return prev;
          return data.items[0]?.slug ?? '';
        });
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
  }, [filter, version]);

  // Load prompt detail whenever selectedSlug changes
  useEffect(() => {
    if (!selectedSlug) {
      setPromptDetail(null);
      return;
    }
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

    const controller = new AbortController();
    setDetailLoading(true);
    loadSpeakingPromptDetail(selectedSlug, controller.signal)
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
  }, [selectedSlug, stopAllMediaAndTimers]);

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

  const activePrompt = promptDetail ?? prompts.find(p => p.slug === selectedSlug) ?? null;
  selectedPromptRef.current = activePrompt;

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

      // Start SpeechRecognition in parallel if supported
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
              : 'Trình duyệt không hỗ trợ chuyển giọng nói thành chữ trực tiếp. Bạn có thể nhập/chỉnh bản ghi chữ bên dưới.',
          );
        }
      } else {
        setSpeechNotice(
          en
            ? 'Your audio is recording! This browser does not support automatic speech-to-text, so type your spoken response below to grade.'
            : 'Đang thu âm giọng của bạn! Trình duyệt này chưa hỗ trợ tự động chuyển giọng nói thành chữ — hãy nhập nội dung bạn nói bên dưới để chấm điểm.',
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
      const graded = await submitSpeakingAttempt(activePrompt.slug, {
        transcript: combinedTranscript,
        durationSeconds: Math.min(300, Math.max(1, inferredDuration)),
      });
      setActiveAttempt(graded);
      setVersion(v => v + 1);
    } catch (cause) {
      setSubmitError(
        cause instanceof Error ? cause.message : t('Chưa thể chấm bài nói lúc này. Hãy thử lại.', 'Could not grade speaking attempt.'),
      );
    } finally {
      setSubmitting(false);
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

  return (
    <PageContainer className="grid gap-6 py-2">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-caption font-semibold text-link">TOEIC Speaking · 0–200</span>
            <Badge tone={aiAvailable ? 'success' : 'accent'} size="sm">
              <Sparkles size={13} aria-hidden="true" />
              {aiAvailable
                ? t('AI Coach đang hoạt động', 'AI Coach live')
                : t('Chấm chuẩn hóa Heuristic', 'Heuristic rubric active')}
            </Badge>
          </div>
          <h1 className="mb-0 mt-1 flex items-center gap-3 text-page font-bold">
            <Mic size={28} className="text-link" aria-hidden="true" />
            {t('Luyện nói TOEIC AI', 'AI TOEIC Speaking Coach')}
          </h1>
          <p className="mb-0 mt-2 max-w-prose text-ui text-ink-muted">
            {t(
              'Luyện đủ 4 dạng bài TOEIC Speaking chuẩn: đồng hồ chuẩn bị & nói, thu giọng trực tiếp, chấm thang 0–200 kèm nhận xét lỗi phát âm người Việt.',
              'Practice all 4 official TOEIC Speaking tasks with prep/speak timers, live voice recording, 0–200 scoring, and Vietnamese L1 coaching.',
            )}
          </p>
        </div>
        <Button size="sm" onClick={() => setVersion(v => v + 1)} disabled={promptsLoading}>
          <RefreshCw size={16} className={promptsLoading ? 'animate-spin motion-reduce:animate-none' : undefined} aria-hidden="true" />
          {t('Làm mới', 'Refresh')}
        </Button>
      </header>

      {/* Summary metrics for signed-in users */}
      {user && history && history.summary.totalAttempts > 0 && (
        <section aria-label={t('Thống kê luyện nói của bạn', 'Your speaking stats')} className="grid gap-3 sm:grid-cols-3">
          <Card padding="sm" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">{t('Số lượt đã luyện', 'Completed attempts')}</span>
            <strong className="text-section font-bold tabular-nums">{history.summary.totalAttempts}</strong>
          </Card>
          <Card padding="sm" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">{t('Điểm trung bình', 'Average score')}</span>
            <strong className="text-section font-bold tabular-nums">
              {history.summary.averageOverallScore}
              <span className="text-caption font-normal text-ink-muted">/200</span>
            </strong>
          </Card>
          <Card padding="sm" tone="tint" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">{t('Điểm cao nhất', 'Personal best')}</span>
            <strong className="text-section font-bold text-link tabular-nums">
              {history.summary.bestOverallScore}
              <span className="text-caption font-normal text-ink-muted">/200</span>
            </strong>
          </Card>
        </section>
      )}

      {/* Task Type Filter Pills */}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('Lọc theo dạng bài Speaking', 'Filter by speaking task')}>
        {taskFilters.map(task => {
          const active = filter === task;
          return (
            <Button
              key={task}
              size="sm"
              variant={active ? 'primary' : 'secondary'}
              pressed={active}
              onClick={() => setFilter(task)}
            >
              {task === 'ALL' ? t('Tất cả dạng bài', 'All tasks') : speakingTaskLabel(task, en)}
            </Button>
          );
        })}
      </div>

      {promptsLoading && prompts.length === 0 ? (
        <ListSkeleton kind="cards" count={2} />
      ) : promptsError ? (
        <Card padding="lg" className="grid min-h-48 content-center justify-items-center gap-3 text-center">
          <p role="alert" className="m-0 text-danger">{promptsError}</p>
          <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button>
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(17rem,22rem)_minmax(0,1fr)]">
          {/* Prompt Picker List */}
          <aside aria-label={t('Danh sách đề luyện nói', 'Speaking prompt list')} className="grid gap-3">
            {prompts.map(item => {
              const selected = item.slug === selectedSlug;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveAttempt(null);
                    setSelectedSlug(item.slug);
                  }}
                  aria-current={selected ? 'true' : undefined}
                  className={cx(
                    'press-effect sketch-surface grid gap-2 rounded-card border-2 p-4 text-left font-inherit shadow-card transition-colors',
                    selected
                      ? 'border-link bg-accent/45 text-ink'
                      : 'border-edge bg-surface text-ink hover:bg-surface-muted',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <Badge tone={selected ? 'accent' : 'neutral'} size="sm">
                      {speakingTaskLabel(item.taskType, en)}
                    </Badge>
                    <span className="text-caption text-ink-muted">
                      {speakingDifficultyLabel(item.difficulty, en)}
                    </span>
                  </div>
                  <strong className="text-ui font-bold leading-snug">{item.title}</strong>
                  <span className="text-caption text-ink-muted">{item.titleVi}</span>
                  <span className="inline-flex items-center gap-2 text-caption text-ink-muted tabular-nums">
                    <Clock size={13} aria-hidden="true" />
                    {t(`Chuẩn bị ${item.prepSeconds}s · Nói ${item.speakSeconds}s`, `Prep ${item.prepSeconds}s · Speak ${item.speakSeconds}s`)}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Main Speaking Studio */}
          <StableContent contentClassName="grid min-w-0 gap-5">
            {activePrompt ? (
              <>
                <Card as="section" padding="lg" className="grid gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="accent" size="md">{speakingTaskLabel(activePrompt.taskType, en)}</Badge>
                      <Badge tone="outline" size="md">{speakingDifficultyLabel(activePrompt.difficulty, en)}</Badge>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-ink-muted tabular-nums">
                      <Timer size={15} aria-hidden="true" />
                      {t(
                        `Chuẩn bị ${activePrompt.prepSeconds}s · Nói ${activePrompt.speakSeconds}s`,
                        `Prep ${activePrompt.prepSeconds}s · Speak ${activePrompt.speakSeconds}s`,
                      )}
                    </span>
                  </div>

                  <div>
                    <h2 className="m-0 text-section font-bold">{activePrompt.title}</h2>
                    <p className="mb-0 mt-1 text-ui text-ink-muted">{activePrompt.titleVi}</p>
                  </div>

                  {activePrompt.imageUrl && !imageError && (
                    <div className="overflow-hidden rounded-control border-2 border-edge bg-surface-muted">
                      <img
                        src={activePrompt.imageUrl}
                        alt={activePrompt.title}
                        className="max-h-72 w-full object-cover"
                        onError={() => setImageError(true)}
                      />
                    </div>
                  )}

                  <div className="rounded-control border-2 border-dashed border-line bg-surface-muted/50 p-4 sm:p-5">
                    <p className="m-0 font-reading text-learning leading-relaxed text-ink">
                      {activePrompt.promptText}
                    </p>
                    <p className="mb-0 mt-2.5 text-ui text-ink-muted">{activePrompt.promptTextVi}</p>
                  </div>

                  {activePrompt.keyVocabulary.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-caption font-semibold text-ink-muted">
                        {t('Từ khóa gợi ý:', 'Key vocabulary:')}
                      </span>
                      {activePrompt.keyVocabulary.map(word => (
                        <Badge key={word} tone="neutral" size="sm">
                          {word}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="grid gap-2">
                    <details className="rounded-control border border-line bg-warning/10 px-4 py-3">
                      <summary className="flex cursor-pointer items-center gap-2 font-semibold">
                        <Lightbulb size={16} className="text-link" aria-hidden="true" />
                        {t('Mẹo phát âm & làm bài (dành cho người Việt)', 'Vietnamese L1 speaking tip')}
                      </summary>
                      <p className="mb-0 mt-2 text-ui text-ink-muted">{activePrompt.tipVi}</p>
                    </details>

                    {promptDetail?.sampleAnswer && (
                      <details className="rounded-control border border-line bg-accent/20 px-4 py-3">
                        <summary className="flex cursor-pointer items-center gap-2 font-semibold">
                          <BookOpen size={16} className="text-link" aria-hidden="true" />
                          {t('Xem bài mẫu tham khảo (nên tự nói trước)', 'View sample answer (try speaking first)')}
                        </summary>
                        <p className="mb-0 mt-2 font-reading text-ui leading-relaxed text-ink">
                          {promptDetail.sampleAnswer}
                        </p>
                      </details>
                    )}
                    {detailLoading && (
                      <p role="status" className="m-0 text-caption text-ink-muted">
                        {t('Đang tải chi tiết đề…', 'Loading prompt details…')}
                      </p>
                    )}
                  </div>
                </Card>

                {/* Recorder & Transcript Studio Card */}
                <Card as="section" padding="lg" className="grid gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="m-0 text-learning font-bold">
                        {t('Phòng thu & Chấm điểm', 'Recording & Grading Studio')}
                      </h3>
                      <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                        {speechSupported
                          ? t(
                              'Hệ thống tự chuyển giọng nói thành chữ khi bạn nói. Bạn có thể chỉnh lại bản ghi chữ trước khi chấm.',
                              'Live speech-to-text transcribes as you speak. You can refine the transcript before grading.',
                            )
                          : t(
                              'Ghi âm để tự nghe lại và nhập nội dung bạn đã nói vào ô bên dưới để AI chấm điểm.',
                              'Record audio for playback and type what you spoke below for scoring.',
                            )}
                      </p>
                    </div>

                    {(phase === 'prep' || phase === 'recording') && (
                      <div
                        role="status"
                        className={cx(
                          'rounded-control border-2 px-4 py-2 text-center shadow-card',
                          phase === 'recording'
                            ? 'border-danger bg-danger/10 text-danger'
                            : 'border-link bg-accent/40 text-ink',
                        )}
                      >
                        <span className="block text-caption font-semibold">
                          {phase === 'prep' ? t('Chuẩn bị', 'Prep time') : t('Đang nói', 'Speaking')}
                        </span>
                        <strong className="text-section font-bold tabular-nums">{countdown}s</strong>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {phase === 'prep' ? (
                      <>
                        <Button variant="primary" onClick={() => void startRecordingNow()}>
                          <Mic size={17} aria-hidden="true" />
                          {t('Bắt đầu nói ngay', 'Start speaking now')}
                        </Button>
                        <Button variant="secondary" onClick={handleStop}>
                          <Square size={16} aria-hidden="true" />
                          {t('Hủy chuẩn bị', 'Cancel prep')}
                        </Button>
                      </>
                    ) : phase === 'recording' ? (
                      <Button variant="danger" onClick={handleStop}>
                        <Square size={16} aria-hidden="true" />
                        {t('Dừng ghi âm', 'Stop recording')} · {elapsedSeconds}s
                      </Button>
                    ) : (
                      <>
                        <Button variant="secondary" disabled={phase === 'requesting'} onClick={startPrepTimer}>
                          <Timer size={17} aria-hidden="true" />
                          {t(`Chuẩn bị ${activePrompt.prepSeconds}s`, `Prep ${activePrompt.prepSeconds}s`)}
                        </Button>
                        <Button variant="primary" disabled={phase === 'requesting'} onClick={() => void startRecordingNow()}>
                          <Mic size={17} aria-hidden="true" />
                          {phase === 'requesting'
                            ? t('Đang mở micro…', 'Opening mic…')
                            : phase === 'ready'
                              ? t('Ghi âm lại', 'Record again')
                              : t('Ghi âm ngay', 'Record now')}
                        </Button>
                        {(transcript || audioUrl) && (
                          <Button variant="ghost" onClick={handleReset}>
                            <RotateCcw size={16} aria-hidden="true" />
                            {t('Làm mới', 'Clear')}
                          </Button>
                        )}
                      </>
                    )}
                  </div>

                  {micError && (
                    <p role="alert" className="m-0 flex items-start gap-2 rounded-control border border-danger bg-danger/10 px-3.5 py-2.5 text-ui text-danger">
                      <MicOff size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{micError}</span>
                    </p>
                  )}

                  {speechNotice && (
                    <p role="status" className="m-0 rounded-control border border-line bg-accent/25 px-3.5 py-2.5 text-caption text-ink-muted">
                      {speechNotice}
                    </p>
                  )}

                  {audioUrl && (
                    <div className="grid gap-1.5 rounded-control border border-line bg-surface-muted/50 p-3">
                      <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-ink-muted">
                        <Volume2 size={15} aria-hidden="true" />
                        {t('Nghe lại bản ghi âm của bạn', 'Play back your recording')}
                      </span>
                      <audio controls src={audioUrl} className="w-full" aria-label={t('Bản ghi âm của bạn', 'Your recording')} />
                    </div>
                  )}

                  <div className="grid gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="speaking-transcript-input" className="font-semibold text-ink">
                        {t('Bản ghi lời nói (có thể chỉnh sửa thủ công)', 'Spoken transcript (editable)')}
                      </label>
                      <span className="text-caption text-ink-muted tabular-nums">
                        {wordCount} {t('từ', 'words')}
                        {elapsedSeconds > 0 && ` · ${elapsedSeconds}s`}
                        {liveWpm != null && ` · ~${liveWpm} WPM`}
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
                        'Bấm "Ghi âm ngay" để nói tiếng Anh, hoặc nhập câu trả lời của bạn tại đây…',
                        'Click "Record now" and speak in English, or type your response here…',
                      )}
                      className="w-full resize-y rounded-control border-2 border-edge bg-surface p-3.5 font-reading text-ui text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-link"
                    />
                  </div>

                  {submitError && (
                    <p role="alert" className="m-0 text-ui text-danger">
                      {submitError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {!ready ? (
                      <span className="text-caption text-ink-muted">{t('Đang kiểm tra tài khoản…', 'Checking account…')}</span>
                    ) : user ? (
                      <Button
                        variant="primary"
                        disabled={submitting || wordCount === 0}
                        busy={submitting}
                        onClick={() => void handleSubmit()}
                      >
                        <Send size={17} aria-hidden="true" />
                        {submitting
                          ? t('AI đang chấm điểm & phân tích…', 'Grading your speech…')
                          : t('Chấm điểm TOEIC Speaking (0–200)', 'Grade TOEIC Speaking (0–200)')}
                      </Button>
                    ) : (
                      <Button variant="primary" onClick={showLogin}>
                        {t('Đăng nhập để chấm điểm AI', 'Sign in to get AI score')}
                      </Button>
                    )}
                    <span className="text-caption text-ink-muted">
                      {t('Bản ghi âm giữ cục bộ trên thiết bị của bạn.', 'Audio stays locally on your device.')}
                    </span>
                  </div>
                </Card>

                {/* Graded Result Card */}
                {activeAttempt && (
                  <Card as="section" aria-labelledby="speaking-result-heading" tone="tint" padding="lg" className="grid gap-5">
                    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="accent" size="md">
                            <Award size={14} aria-hidden="true" />
                            CEFR {activeAttempt.cefrLevel}
                          </Badge>
                          <Badge tone={activeAttempt.gradingMode === 'ai' ? 'success' : 'neutral'} size="md">
                            {activeAttempt.gradingMode === 'ai' ? 'AI Coach' : 'Heuristic Rubric'}
                          </Badge>
                          <Badge tone="outline" size="md">
                            {activeAttempt.wordsPerMinute} WPM · {activeAttempt.durationSeconds}s
                          </Badge>
                        </div>
                        <h3 id="speaking-result-heading" className="mb-0 mt-2 text-section font-bold">
                          {activeAttempt.promptTitle}
                        </h3>
                        <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                          {formatDate(activeAttempt.createdAt)}
                        </p>
                      </div>
                      <div className="rounded-control border-2 border-edge bg-surface px-5 py-3 text-center shadow-card">
                        <p className="m-0 text-caption text-ink-muted">TOEIC Speaking</p>
                        <p className="m-0 text-[2.25rem] font-bold leading-none text-link tabular-nums">
                          {activeAttempt.overallScore}
                          <span className="text-ui font-normal text-ink-muted">/200</span>
                        </p>
                      </div>
                    </header>

                    {/* 4 Rubric Sub-scores (0..100) */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        { label: t('Phát âm (Pronunciation)', 'Pronunciation'), value: activeAttempt.pronunciationScore },
                        { label: t('Ngữ pháp (Grammar)', 'Grammar'), value: activeAttempt.grammarScore },
                        { label: t('Từ vựng (Vocabulary)', 'Vocabulary'), value: activeAttempt.vocabularyScore },
                        { label: t('Mạch lạc (Coherence)', 'Coherence'), value: activeAttempt.coherenceScore },
                      ].map(metric => (
                        <div key={metric.label} className="rounded-control border border-line bg-surface p-3.5">
                          <div className="mb-1.5 flex items-baseline justify-between gap-2">
                            <span className="text-caption font-semibold">{metric.label}</span>
                            <strong className="text-ui tabular-nums">{metric.value}/100</strong>
                          </div>
                          <ProgressBar value={metric.value} max={100} aria-label={metric.label} />
                        </div>
                      ))}
                    </div>

                    <div className="rounded-control border border-line bg-surface p-4">
                      <h4 className="mb-1.5 mt-0 text-ui font-bold">
                        {t('Nhận xét tổng quan (L1 Tiếng Việt)', 'Coach feedback')}
                      </h4>
                      <p className="m-0 text-ui leading-relaxed text-ink">{activeAttempt.feedbackVi}</p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-control border border-success/40 bg-success/10 p-4">
                        <h4 className="mb-2 mt-0 flex items-center gap-1.5 text-ui font-bold text-success">
                          <CheckCircle2 size={17} aria-hidden="true" />
                          {t('Điểm mạnh', 'Strengths')}
                        </h4>
                        <ul className="m-0 grid list-disc gap-1.5 pl-5 text-ui">
                          {activeAttempt.strengthsVi.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-control border border-line bg-warning/10 p-4">
                        <h4 className="mb-2 mt-0 flex items-center gap-1.5 text-ui font-bold">
                          <Lightbulb size={17} className="text-link" aria-hidden="true" />
                          {t('Cần cải thiện', 'Focus next')}
                        </h4>
                        <ul className="m-0 grid list-disc gap-1.5 pl-5 text-ui">
                          {activeAttempt.improvementsVi.map((imp, i) => (
                            <li key={i}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {activeAttempt.improvedSample && (
                      <div className="rounded-control border-2 border-edge bg-surface p-4">
                        <h4 className="mb-1.5 mt-0 flex items-center gap-1.5 text-ui font-bold text-link">
                          <Sparkles size={16} aria-hidden="true" />
                          {t('Phiên bản nâng cấp tự nhiên hơn', 'Improved native-like version')}
                        </h4>
                        <p className="m-0 font-reading text-ui leading-relaxed text-ink">
                          {activeAttempt.improvedSample}
                        </p>
                      </div>
                    )}
                  </Card>
                )}
              </>
            ) : (
              <Card padding="lg">
                <p className="m-0 text-ui text-ink-muted">
                  {t('Chọn một bài nói ở cột bên trái để bắt đầu.', 'Select a speaking prompt to begin.')}
                </p>
              </Card>
            )}
          </StableContent>
        </div>
      )}

      {/* Attempt History */}
      {user && (
        <section aria-labelledby="speaking-history-heading" className="grid gap-3">
          <h2 id="speaking-history-heading" className="m-0 text-section font-bold">
            {t('Lịch sử bài luyện nói của bạn', 'Your speaking history')}
          </h2>
          {historyLoading && !history ? (
            <p role="status" className="m-0 text-ui text-ink-muted">
              {t('Đang tải lịch sử…', 'Loading history…')}
            </p>
          ) : !history || history.items.length === 0 ? (
            <Card padding="md">
              <p className="m-0 text-ui text-ink-muted">
                {t('Bạn chưa có bài luyện nói nào được chấm. Hãy thử bài đầu tiên ở trên!', 'No graded speaking attempts yet. Try your first prompt above!')}
              </p>
            </Card>
          ) : (
            <div className="overflow-hidden rounded-card border-2 border-edge bg-surface shadow-card">
              {history.items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveAttempt(item);
                    setSelectedSlug(item.promptSlug);
                  }}
                  className={cx(
                    'flex w-full flex-wrap items-center justify-between gap-3 border-0 border-b border-line bg-transparent px-4 py-3.5 text-left font-inherit text-ink last:border-0 hover:bg-accent/25',
                    activeAttempt?.id === item.id && 'bg-accent/35',
                  )}
                >
                  <div className="min-w-0">
                    <p className="m-0 font-bold">{item.promptTitle}</p>
                    <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                      {speakingTaskLabel(item.taskType, en)} · {item.wordsPerMinute} WPM · {formatDate(item.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="accent" size="sm">{item.cefrLevel}</Badge>
                    <strong className="text-learning font-bold text-link tabular-nums">
                      {item.overallScore}/200
                    </strong>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </PageContainer>
  );
}
