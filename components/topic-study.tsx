'use client';

import { SentencePractice } from './sentence-practice';
import { useStudyCombo } from './study/use-study-combo';
import { ChoiceUnavailable } from './study/choice-unavailable';
import { ComboPill } from './study/combo-pill';
import { studyFeedbackCopy } from '../lib/study-feedback-copy';
import { StableContent } from './ui/stable-content';

import Image from 'next/image';
import {
  Baseline,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Keyboard,
  Layers,
  Headphones,
  Play,
  Pause,
  Star,
  X,
  PencilLine,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { topicCopy, type Topic, type Word } from '../lib/content';
import { useProgress } from './progress-provider';
import {
  buildDistractorRound,
  parseConfusions,
  type DistractorWord,
  type Confusion,
} from '../lib/distractor-engine';
import { vocabularyRequest } from '../lib/vocabulary-api';
import { wordImage } from '../lib/vocabulary-api';
import { cx } from '../lib/ui-variants';
import { ignoreStudyShortcut, isStudyControl, isStudyTextInput } from '../lib/study-keyboard';
import {
  normalizeAnswer,
  fillPrompt,
  splitFillExample,
  formatPartOfSpeech,
} from '../lib/vocabulary';
import { usePreferences } from './preferences-provider';
import { useUnitLearning } from './use-unit-learning';
import { vocabularySaveErrorMessage } from '../lib/vocabulary-save-error';
import { useAttemptDuration } from './study/use-attempt-duration';
import { useAnswerFeedback } from './study/use-answer-feedback';
import {
  SpeakButton,
  playPronunciation,
  playPronunciationToEnd,
  stopPronunciation,
} from './speak-button';
import {
  AutoplaySettings,
  defaultAutoplayOptions,
  type AutoplayOptions,
} from './study/autoplay-settings';
import { AnswerOption } from './study/answer-option';
import { AnswerSuccessBurst } from './study/answer-success-burst';
import { StudyModeSwitcher } from './study/study-mode-switcher';
import { StudyScore } from './study/study-score';
import { StudyShell } from './study/study-shell';
import { TopicDictation } from './study/topic-dictation';
import { StudyShortcuts } from './study-shortcuts';
import { TopicFlashcard } from './topic-flashcard';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';
import { usePageTitle } from './ui-text';
import { VocabularyLearningSpace } from './study/vocabulary-learning-space';

const modes = [
  ['flash', Layers, 'Flashcard', 'Flashcards'],
  ['choice', BookOpen, 'Trắc nghiệm', 'Quiz'],
  ['typing', Keyboard, 'Gõ từ', 'Typing'],
  ['fill', PencilLine, 'Điền câu', 'Gap fill'],
  ['listening', Headphones, 'Nghe chép', 'Dictation'],
] as const;
type Mode = (typeof modes)[number][0];
const flashTabClass = cx(segmentButtonClass, 'whitespace-nowrap');

type TopicStudyProps = {
  topic: Topic;
  cover: string;
  bookHref: string;
  level: string;
  distractorPool?: DistractorWord[];
  distractorPoolLoading?: boolean;
};
export function TopicStudy(props: TopicStudyProps) {
  return (
    <VocabularyLearningSpace
      {...props}
      renderPlayer={(words, finish, report, learning, initialMode) => (
        <TopicStudyPlayer
          {...props}
          topic={{ ...props.topic, words }}
          onFinish={finish}
          onReport={report}
          learning={learning}
          initialMode={initialMode}
        />
      )}
    />
  );
}
export function TopicStudyPlayer({
  topic,
  distractorPool = [],
  distractorPoolLoading = false,
  cover,
  bookHref,
  level,
  onFinish,
  onReport,
  learning,
  initialMode,
}: TopicStudyProps & {
  onFinish: () => void;
  onReport: (word: Word, correct: boolean, best?: number) => void;
  learning: ReturnType<typeof useUnitLearning>;
  initialMode: 'flash' | 'typing';
}) {
  const { preferences, ui } = usePreferences();
  const feedbackSound = useAnswerFeedback();
  const combo = useStudyCombo();
  const { user } = useProgress();
  const [pointsError, setPointsError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [dictationBusy, setDictationBusy] = useState(false);
  const checkLock = useRef(false);
  const pendingCheck = useRef<{
    value: string;
    localCorrect: boolean;
    mode: 'choice' | 'typing' | 'fill';
    duration?: number;
    selectedOptionId?: string;
  } | null>(null);
  const ready = learning.ready && !learning.saving;
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);
  const { title } = topicCopy(topic, preferences.language);
  usePageTitle(title);

  const [order, setOrder] = useState(topic.words.map((_, index) => index));
  const [position, setPosition] = useState(0);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [roundSeed, setRoundSeed] = useState(topic.slug);
  const [history, setHistory] = useState<{ owner?: string; items: Confusion[] }>({ items: [] });
  const confusions = history.owner === user?.id ? history.items : [];
  const [roundContext, setRoundContext] = useState({
    owner: user?.id,
    awaitingPool: false,
    pool: distractorPool,
    confusions: [] as Confusion[],
    reviewIds: new Set<string>(),
  });
  useEffect(() => {
    setRoundSeed(`${Date.now()}:${Math.random()}`);
  }, []);
  useEffect(() => {
    setHistory({ owner: user?.id, items: [] });
    if (!user || !topic.unitId) return;
    const controller = new AbortController();
    void vocabularyRequest<Confusion[]>(
      `/me/units/${encodeURIComponent(topic.unitId)}/confusions`,
      { private: true, signal: controller.signal }
    )
      .then(value => {
        if (!controller.signal.aborted)
          setHistory({ owner: user.id, items: parseConfusions(value) });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [user?.id, topic.unitId]);
  useEffect(() => {
    if (roundContext.awaitingPool && !distractorPoolLoading)
      setRoundContext(current => ({ ...current, pool: distractorPool, awaitingPool: false }));
  }, [roundContext.awaitingPool, distractorPoolLoading, distractorPool]);
  const roundQuestions = useMemo(() => {
    if ((mode !== 'choice' && mode !== 'fill') || roundContext.awaitingPool)
      return new Map<number, ReturnType<typeof buildDistractorRound>[number]>();
    // Question content belongs to the word, independently of presentation order.
    // Shuffling the remaining queue must not replace options under a selected answer.
    const indices = topic.words.flatMap((item, index) =>
      mode === 'fill' && !fillPrompt(item) ? [] : [index]
    );
    const deck = indices.map(index => topic.words[index]);
    const questions = buildDistractorRound(
      deck,
      {
        ...roundContext,
        confusions: roundContext.owner === user?.id ? roundContext.confusions : [],
        seed: `${roundSeed}:${mode}`,
        reviewIds: roundContext.owner === user?.id ? roundContext.reviewIds : undefined,
      },
      mode,
      deck.map(item => splitFillExample(item) ?? { before: '', after: '' })
    );
    return new Map(indices.map((index, slot) => [index, questions[slot]]));
  }, [mode, topic.words, roundSeed, roundContext, user?.id]);
  const [example, setExample] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [automatic, setAutomatic] = useState(false);
  const [autoplaySettingsOpen, setAutoplaySettingsOpen] = useState(false);
  const [autoplayOptions, setAutoplayOptions] = useState(defaultAutoplayOptions);
  const [autoplayCycle, setAutoplayCycle] = useState(0);
  const [autoplayError, setAutoplayError] = useState(false);
  const autoplayController = useRef<AbortController | null>(null);
  function stopAutomatic() {
    autoplayController.current?.abort();
    setAutomatic(false);
  }
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<boolean | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, boolean>>({});
  const [typingAnswers, setTypingAnswers] = useState<Record<string, boolean>>({});
  const [fillAnswers, setFillAnswers] = useState<Record<string, boolean>>({});
  const typingInput = useRef<HTMLInputElement>(null);

  const word = topic.words[order[position]];
  const takeDuration = useAttemptDuration(
    `${user?.id ?? 'guest'}:${mode}:${position}:${word.id ?? word.term}`,
    result === null && (mode === 'choice' || mode === 'typing' || mode === 'fill')
  );
  const knownCount = topic.words.filter(learning.known).length;
  const prompt = fillPrompt(word);
  const fillParts = splitFillExample(word);
  const expectedOption = mode === 'fill' ? word.term : word.meaning;
  const question = roundQuestions.get(order[position]) ?? {
    options: [],
    correctIndex: -1,
    fallback: true,
    neutralizeArticle: false,
  };
  const options = question.options.map(option => option.text);
  const choicesUnavailable = (mode === 'choice' || mode === 'fill') && question.fallback;
  const selectedSource = question.options.find(option => option.text === answer)?.word;
  const displayedPrompt =
    question.neutralizeArticle && fillParts
      ? `${fillParts.before.replace(/(?:a|an)\s+$/i, 'a/an ')}______${fillParts.after}`
      : prompt;

  const choiceAnswers = mode === 'fill' ? fillAnswers : quizAnswers;
  const quizCorrect = Object.values(choiceAnswers).filter(Boolean).length;
  const quizAnswered = Object.keys(choiceAnswers).length;
  const typingCorrect = Object.values(typingAnswers).filter(Boolean).length;
  const typingAnswered = Object.keys(typingAnswers).length;

  useEffect(() => {
    if (mode === 'typing' && result === null) typingInput.current?.focus({ preventScroll: true });
  }, [mode, position, result]);

  useEffect(
    () => () => {
      stopPronunciation();
    },
    [word.term, mode]
  );

  function flipCard() {
    stopAutomatic();
    setRevealed(current => !current);
    if (!revealed)
      playPronunciation(
        example ? word.example : word.term,
        preferences.voice,
        word.audio,
        example ? 'EXAMPLE' : 'WORD'
      );
    else stopPronunciation();
  }

  function advance() {
    if (checkLock.current || pendingCheck.current || learning.saving || learning.error) return;
    feedbackSound.stop();
    if (position === order.length - 1) {
      stopAutomatic();
      onFinish();
      return;
    }
    setPosition(current => (current + 1) % order.length);
    setRevealed(false);
    setAnswer('');
    setResult(null);
  }
  function navigateCard(direction: -1 | 1) {
    if (learning.saving || learning.error) return;
    stopAutomatic();
    if (direction === 1) return advance();
    feedbackSound.stop();
    setPosition(current => (current - 1 + order.length) % order.length);
    setRevealed(false);
  }

  async function remember(value: boolean) {
    stopAutomatic();
    if (!revealed) return;
    if (await learning.update([word], { known: value })) {
      onReport(word, value);
      advance();
    }
  }
  useEffect(() => {
    if (!automatic || mode !== 'flash') return;
    const controller = new AbortController();
    autoplayController.current = controller;
    const { signal } = controller;
    function wait(seconds: number) {
      return new Promise<void>((resolve, reject) => {
        const abort = () => {
          window.clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        };
        const timer = window.setTimeout(() => {
          signal.removeEventListener('abort', abort);
          resolve();
        }, seconds * 1000);
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) abort();
      });
    }
    async function read(text: string, kind: 'WORD' | 'EXAMPLE') {
      if (!text.trim()) return;
      for (let repeat = 0; repeat < autoplayOptions.repeats; repeat++) {
        await playPronunciationToEnd(text, preferences.voice, word.audio, kind, signal);
      }
    }
    async function run() {
      try {
        setRevealed(false);
        if (autoplayOptions.listenWord) await read(word.term, 'WORD');
        await wait(autoplayOptions.flipSeconds);
        if (signal.aborted) return;
        setRevealed(true);
        if (autoplayOptions.listenExample) await read(word.example, 'EXAMPLE');
        await wait(autoplayOptions.nextSeconds);
        if (signal.aborted) return;
        setRevealed(false);
        if (position === order.length - 1) {
          stopAutomatic();
          onFinish();
          return;
        }
        setPosition(current => current + 1);
        setAutoplayCycle(current => current + 1);
      } catch {
        if (!signal.aborted) {
          stopAutomatic();
          setAutoplayError(true);
        }
      }
    }
    void run();
    const pauseWhenHidden = () => {
      if (document.hidden) stopAutomatic();
    };
    const pauseOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stopAutomatic();
    };
    const dialogs = new MutationObserver(() => {
      if (document.querySelector('dialog[open]')) stopAutomatic();
    });
    dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    document.addEventListener('visibilitychange', pauseWhenHidden);
    window.addEventListener('keydown', pauseOnEscape);
    return () => {
      controller.abort();
      if (autoplayController.current === controller) autoplayController.current = null;
      dialogs.disconnect();
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      window.removeEventListener('keydown', pauseOnEscape);
    };
  }, [
    automatic,
    mode,
    position,
    order.length,
    word,
    autoplayOptions,
    autoplayCycle,
    preferences.voice,
  ]);
  useEffect(() => {
    function keydown(event: globalThis.KeyboardEvent) {
      if (ignoreStudyShortcut(event)) return;
      const editing = isStudyTextInput(event.target);
      const control = isStudyControl(event.target);
      const flashFocused =
        event.target instanceof HTMLElement &&
        Boolean(event.target.closest('[data-study-flashcard], [data-card-nav]'));
      if (mode === 'flash' && !editing) {
        if ((event.code === 'Space' || event.key === 'Enter') && !control) {
          event.preventDefault();
          flipCard();
          return;
        }
        if (!control || flashFocused || /^[12av]$/i.test(event.key)) {
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            navigateCard(event.key === 'ArrowRight' ? 1 : -1);
            return;
          }
          if ((event.key === '1' || event.key === '2') && ready) {
            event.preventDefault();
            void remember(event.key === '2');
            return;
          }
          if (event.key.toLowerCase() === 'v' && topic.words.some(item => item.example)) {
            event.preventDefault();
            stopAutomatic();
            setExample(current => !current);
            setRevealed(false);
            return;
          }
          if (event.key.toLowerCase() === 'a') {
            event.preventDefault();
            if (automatic) stopAutomatic();
            else {
              stopPronunciation();
              setAutoplayError(false);
              setAutoplaySettingsOpen(true);
            }
            return;
          }
        }
      }
      if (
        !editing &&
        !control &&
        mode !== 'flash' &&
        mode !== 'listening' &&
        result !== null &&
        (event.key === 'Enter' || event.code === 'Space')
      ) {
        event.preventDefault();
        advance();
        return;
      }
      if (
        !editing &&
        (mode === 'choice' || mode === 'fill') &&
        result === null &&
        /^[1-4]$/.test(event.key)
      ) {
        const option = options[Number(event.key) - 1];
        if (option) {
          event.preventDefault();
          if (event.target instanceof HTMLElement) event.target.blur();
          check(option);
        }
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  // Each tab is a separate practice session. Switching tabs pauses it, rather than
  // starting a new round (including the frozen choices and confirmed answer).
  type TabSession = {
    order: number[];
    position: number;
    roundSeed: string;
    context: typeof roundContext;
    example: boolean;
    revealed: boolean;
    answer: string;
    result: boolean | null;
    combo: ReturnType<typeof combo.snapshot>;
  };
  const sessions = useRef<Partial<Record<Mode, TabSession>>>({});
  const [listeningVisited, setListeningVisited] = useState(false);
  function changeMode(value: Mode) {
    if (
      value === mode ||
      dictationBusy ||
      checkLock.current ||
      pendingCheck.current ||
      learning.saving ||
      learning.error
    )
      return;
    sessions.current[mode] = {
      order,
      position,
      roundSeed,
      context: roundContext,
      example,
      revealed,
      answer,
      result,
      combo: combo.snapshot(),
    };
    feedbackSound.stop();
    stopPronunciation();
    stopAutomatic();
    setAutoplaySettingsOpen(false);
    const saved = sessions.current[value];
    setOrder(
      saved?.order ??
        topic.words.flatMap((item, index) => (value === 'fill' && !fillPrompt(item) ? [] : [index]))
    );
    setPosition(saved?.position ?? 0);
    setRoundSeed(saved?.roundSeed ?? `${Date.now()}:${Math.random()}`);
    setRoundContext(
      saved?.context ?? {
        owner: user?.id,
        awaitingPool: distractorPoolLoading,
        pool: distractorPool,
        confusions,
        reviewIds: new Set(topic.words.filter(learning.known).map(w => w.id ?? w.term)),
      }
    );
    setExample(saved?.example ?? false);
    setRevealed(saved?.revealed ?? false);
    setAnswer(saved?.answer ?? '');
    setResult(saved?.result ?? null);
    if (saved) combo.restore(saved.combo);
    else combo.reset();
    if (value === 'listening') setListeningVisited(true);
    setMode(value);
  }
  async function syncCheck(command: NonNullable<typeof pendingCheck.current>) {
    if (checkLock.current) return;
    checkLock.current = true;
    setChecking(true);
    setPointsError(false);
    const verdict = await learning.grade(
      word,
      command.mode,
      command.value,
      command.localCorrect,
      command.duration,
      command.selectedOptionId
    );
    if (verdict === undefined) setPointsError(true);
    else {
      pendingCheck.current = null;
      setResult(verdict);
      const emotional = combo.record(verdict, `${mode}:${position}:${word.id ?? word.term}`);
      feedbackSound.play(verdict, emotional.streak);
      onReport(word, verdict, emotional.bestStreak);
      if (mode === 'choice')
        setQuizAnswers(current => ({ ...current, [word.id ?? word.term]: verdict }));
      if (mode === 'typing')
        setTypingAnswers(current => ({ ...current, [word.id ?? word.term]: verdict }));
      if (mode === 'fill')
        setFillAnswers(current => ({ ...current, [word.id ?? word.term]: verdict }));
    }
    checkLock.current = false;
    setChecking(false);
  }
  function check(value: string) {
    if (
      result !== null ||
      checkLock.current ||
      !ready ||
      (mode !== 'choice' && mode !== 'typing' && mode !== 'fill') ||
      choicesUnavailable
    )
      return;
    const selected =
      mode !== 'typing' ? question.options.find(option => option.text === value) : undefined;
    const gradeMode = mode;
    const rawValue = selected
      ? mode === 'choice'
        ? selected.word.meaning
        : selected.word.term
      : value;
    const correct =
      normalizeAnswer(rawValue) ===
      normalizeAnswer(gradeMode === 'choice' ? word.meaning : word.term);
    stopPronunciation();
    setAnswer(value);
    setResult(correct);
    const command = {
      value: rawValue,
      localCorrect: correct,
      mode: gradeMode,
      duration: takeDuration(),
      selectedOptionId: selected?.word.id,
    };
    pendingCheck.current = command;
    void syncCheck(command);
  }

  const toolbar = (
    <div className="vocab-study-toolbar flex min-h-[2.25rem] flex-wrap items-center justify-between gap-1.5">
      {mode === 'flash' && (
        <SegmentedControl
          size="sm"
          activeIndex={example ? 1 : 0}
          count={2}
          role="group"
          aria-label={label('Nội dung thẻ', 'Card content')}
        >
          <button
            type="button"
            aria-pressed={!example}
            className={cx(
              flashTabClass,
              !example ? 'text-action-ink' : 'text-ink/85 hover:bg-accent/55 hover:text-accent-ink'
            )}
            onClick={() => {
              stopAutomatic();
              setExample(false);
              setRevealed(false);
            }}
          >
            <Baseline
              size={16}
              aria-hidden="true"
              className={cx(
                'transition-transform duration-280 ease-[cubic-bezier(0.22,1.2,0.36,1)] motion-reduce:transition-none',
                !example && 'scale-105'
              )}
            />
            {ui('vocabulary')}
          </button>
          <button
            type="button"
            aria-pressed={example}
            disabled={!topic.words.some(item => item.example)}
            className={cx(
              flashTabClass,
              example
                ? 'text-action-ink'
                : 'text-ink/85 enabled:hover:bg-accent/55 enabled:hover:text-accent-ink'
            )}
            onClick={() => {
              stopAutomatic();
              setExample(true);
              setRevealed(false);
            }}
          >
            <BookOpen
              size={16}
              aria-hidden="true"
              className={cx(
                'transition-transform duration-280 ease-[cubic-bezier(0.22,1.2,0.36,1)] motion-reduce:transition-none',
                example && 'scale-105'
              )}
            />
            {label('Ví dụ', 'Examples')}
          </button>
        </SegmentedControl>
      )}
      <div className="ms-auto flex flex-wrap items-center gap-1.5">
        <StudyShortcuts mode={mode} onOpen={stopAutomatic} />
        <span className="px-1 py-1 text-sm tabular-nums" aria-live="polite">
          {`${position + 1}/${order.length}`}
        </span>
        {mode === 'flash' && (
          <Button
            variant="secondary"
            size="xs"
            pressed={automatic}
            aria-haspopup={automatic ? undefined : 'dialog'}
            className="whitespace-nowrap px-2.5"
            onClick={() => {
              if (automatic) stopAutomatic();
              else {
                stopPronunciation();
                setAutoplayError(false);
                setAutoplaySettingsOpen(true);
              }
            }}
          >
            {automatic ? (
              <Pause size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            {automatic ? label('Dừng tự động', 'Stop auto play') : label('Tự động', 'Auto play')}
          </Button>
        )}
      </div>
    </div>
  );

  const audioBar = (
    <div className="relative z-[1] flex items-center justify-end gap-[0.6rem] px-4 pt-[0.55rem] pb-[0.2rem]">
      {(mode === 'choice' || mode === 'typing' || mode === 'fill') && (
        <span className="study-combo-corner me-auto">
          <ComboPill
            combo={combo}
            en={en}
            variant="corner"
            animate={result !== null && !checking && !pointsError}
          />
        </span>
      )}
      {(mode === 'typing' || mode === 'fill') && (
        <span className="sr-only text-ui italic text-ink-muted @[28rem]:not-sr-only">
          {label('Bí quá thì nghe', 'Need a hint? Listen')}
        </span>
      )}
      {mode === 'flash' && revealed && learning.remote && word.id && (
        <SentencePractice key={word.id} id={word.id} term={word.term} en={en} />
      )}
      <SpeakButton
        onPlay={() => stopAutomatic()}
        audio={word.audio}
        kind={(mode === 'flash' && example) || mode === 'fill' ? 'EXAMPLE' : 'WORD'}
        shortcut
        size="sm"
        iconOnly
        text={
          ((mode === 'flash' && example) || mode === 'fill') && word.example
            ? word.example
            : word.term
        }
      />
    </div>
  );

  function cardArrow(direction: -1 | 1) {
    const previous = direction === -1;
    const Icon = previous ? ChevronLeft : ChevronRight;
    const title = previous
      ? label('Thẻ trước', 'Previous card')
      : position === order.length - 1
        ? label('Kết thúc lượt', 'Finish round')
        : label('Thẻ tiếp theo', 'Next card');
    return (
      <Button
        data-card-nav
        size="sm"
        title={title}
        aria-label={title}
        disabled={learning.saving || Boolean(learning.error) || (previous && order.length === 1)}
        onClick={() => navigateCard(direction)}
      >
        <Icon size={20} aria-hidden="true" />
      </Button>
    );
  }

  const playerFooter = (mode === 'flash' || mode === 'listening') && (
    <div className="grid justify-items-center gap-2 border-t border-edge/22 bg-surface px-4 py-3 dark:border-edge/28">
      <div className="flex max-w-full items-center justify-center gap-2 @[26rem]:gap-3">
        {mode === 'flash' ? (
          <>
            {cardArrow(-1)}
            <div className="grid min-w-0 gap-2 @[26rem]:flex @[26rem]:gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={!ready || !revealed}
                onClick={() => remember(false)}
              >
                <X size={18} aria-hidden="true" />
                {label('Cần ôn thêm', 'Practise again')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!ready || !revealed}
                onClick={() => remember(true)}
              >
                <Check size={18} aria-hidden="true" />
                {label('Đã thuộc', 'Known')}
              </Button>
            </div>
            {cardArrow(1)}
          </>
        ) : (
          <Button
            variant="primary"
            size="sm"
            disabled={checking || pointsError || learning.saving}
            onClick={advance}
          >
            {label('Từ tiếp', 'Next word')}
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );

  const shellTone =
    mode === 'flash' && revealed
      ? 'revealed'
      : (mode === 'choice' || mode === 'fill' || mode === 'typing') && result === false
        ? 'incorrect'
        : (mode === 'choice' || mode === 'fill' || mode === 'typing') && result === true
          ? 'correct'
          : 'default';
  const choiceFeedback =
    result === null ? null : studyFeedbackCopy(result, combo, order.length - position - 1, en);

  return (
    <section
      data-dict-ignore={
        (mode === 'flash' && !revealed) ||
        (['choice', 'fill', 'typing'].includes(mode) && result === null)
          ? ''
          : undefined
      }
      className="@container min-w-0"
      aria-label={label('Lượt học', 'Study round')}
    >
      {pointsError && (
        <div
          role="alert"
          className="mb-3 flex flex-wrap items-center gap-3 rounded-control border border-warning bg-warning/10 p-3 text-ui"
        >
          <span>{vocabularySaveErrorMessage(learning.saveError, en)}</span>
          <Button
            size="sm"
            disabled={checking}
            onClick={() => pendingCheck.current && void syncCheck(pendingCheck.current)}
          >
            {label('Thử lưu lại', 'Retry saving')}
          </Button>
        </div>
      )}
      {checking && (
        <p role="status" className="sr-only">
          {label('Đang lưu kết quả…', 'Saving answer…')}
        </p>
      )}
      {autoplayError && (
        <p role="alert" className="text-danger">
          {label(
            'Không phát được âm thanh. Đã dừng tự động; hãy thử lại hoặc tắt nghe trong cài đặt tự động.',
            'Audio could not be played. Auto play stopped; try again or turn off audio in the auto-play settings.'
          )}
        </p>
      )}
      {learning.saveError && !pointsError && mode !== 'listening' && (
        <p role="alert" className="rounded-control border border-warning bg-warning/10 p-3 text-ui">
          {vocabularySaveErrorMessage(learning.saveError, en)}{' '}
          {label(
            'Bấm lại nút ghi nhớ để thử lưu lại.',
            'Press the recall button again to retry saving.'
          )}
        </p>
      )}
      {topic.unitId && !learning.remote && (
        <p className="text-sm text-ink-muted">
          {label(
            'Đăng nhập để lưu tiến độ trên tài khoản. Tiến độ khách chỉ lưu trên thiết bị này.',
            'Sign in to save progress to your account. Guest progress stays on this device.'
          )}
        </p>
      )}
      <StableContent fill className="vocab-study-workspace">
        {listeningVisited && (
          <div
            className="vocab-dictation-panel"
            hidden={mode !== 'listening'}
            inert={mode !== 'listening'}
          >
            <TopicDictation
              onBusyChange={setDictationBusy}
              active={mode === 'listening'}
              words={topic.words}
              blocked={learning.saving || Boolean(learning.error)}
              saveError={learning.saveError}
              grade={learning.grade}
              onReport={onReport}
              onFinish={onFinish}
            />
          </div>
        )}
        {mode !== 'listening' && (
          <StudyShell
            revealed={mode === 'flash' && revealed}
            tone={shellTone}
            className={
              shellTone === 'correct'
                ? 'vocab-answer-win'
                : shellTone === 'incorrect'
                  ? 'vocab-answer-miss'
                  : undefined
            }
            progress={
              mode === 'choice' || mode === 'fill' || mode === 'typing'
                ? ((mode === 'typing' ? typingAnswered : quizAnswered) / order.length) * 100
                : undefined
            }
            label={label('Luyện từ vựng', 'Vocabulary practice')}
            toolbar={toolbar}
            audio={audioBar}
            footer={playerFooter}
          >
            {shellTone === 'correct' && (
              <AnswerSuccessBurst
                streak={combo.streak}
                key={`${mode}:${position}:${word.id ?? word.term}`}
              />
            )}
            {choicesUnavailable ? (
              <ChoiceUnavailable
                loading={roundContext.awaitingPool}
                en={en}
                hasNext={position < order.length - 1}
                onSkip={advance}
                onSwitch={() => changeMode('typing')}
              />
            ) : mode === 'typing' ? (
              <div
                key={`${mode}:${position}`}
                className="study-question-enter flex flex-1 flex-col px-[clamp(1rem,3vw,1.4rem)] pb-3"
              >
                <header className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-3">
                  <h2 className="m-0 text-[clamp(1.95rem,3.6vw,2.65rem)] leading-[1.18]" lang="vi">
                    {word.meaning}
                  </h2>
                  <Badge
                    tone="outline"
                    size="md"
                    className="min-w-[2.2rem] px-3 py-0.5 text-[1rem]"
                  >
                    {formatPartOfSpeech(word.part)}
                  </Badge>
                </header>
                {result === null ? (
                  <>
                    <form
                      className="grid gap-2.5"
                      onSubmit={event => {
                        event.preventDefault();
                        if (answer.trim()) check(answer);
                      }}
                    >
                      <input
                        ref={typingInput}
                        aria-label={label('Gõ từ tiếng Anh', 'Type the English word')}
                        placeholder={label('Gõ từ tiếng Anh…', 'Type the English word…')}
                        lang="en"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={answer}
                        onChange={event => setAnswer(event.target.value)}
                        className="w-full min-w-0 rounded-[0.45rem] border-2 border-edge/45 bg-surface px-[0.85rem] py-[0.65rem] text-center font-ui text-[clamp(1.1rem,2vw,1.35rem)] font-bold leading-[1.4] text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-ink-muted placeholder:opacity-85 focus:border-edge focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--app-edge)_10%,transparent),2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_20%,transparent)] focus:outline-none focus-visible:outline-none"
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        disabled={!answer.trim()}
                        className="w-full justify-center"
                      >
                        <Keyboard size={18} aria-hidden="true" />
                        {label('Kiểm tra', 'Check answer')}
                      </Button>
                    </form>
                    <div className="flex min-h-[2.3rem] items-center justify-end py-1 text-end">
                      <button
                        type="button"
                        className="cursor-pointer border-0 bg-transparent py-[0.3rem] pr-0 pl-[0.6rem] font-inherit text-ink-muted underline underline-offset-[0.2em]"
                        onClick={() => {
                          setResult(false);
                          const emotional = combo.record(
                            false,
                            `${mode}:${position}:${word.id ?? word.term}`
                          );
                          onReport(word, false, emotional.bestStreak);
                          setTypingAnswers(current => ({
                            ...current,
                            [word.id ?? word.term]: false,
                          }));
                        }}
                      >
                        {label('Xem đáp án', 'Show answer')}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="mb-2.5 grid gap-3">
                    <div
                      role="status"
                      className={cx(
                        'flex min-h-[3.75rem] flex-col items-center justify-center rounded-[0.45rem] border-2 px-4 py-3.5',
                        result
                          ? 'border-dashed border-[var(--app-answer-correct-edge)] bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]'
                          : 'border-[var(--app-answer-incorrect-edge)] bg-[var(--app-answer-incorrect-bg)] text-[var(--app-answer-incorrect-ink)]'
                      )}
                    >
                      <div className="flex items-center justify-center gap-1.5 text-[1rem] font-bold">
                        {result ? (
                          <Check size={18} strokeWidth={2.5} aria-hidden="true" />
                        ) : (
                          <X size={18} strokeWidth={2.5} aria-hidden="true" />
                        )}
                        <span>{choiceFeedback}</span>
                      </div>
                      {!result && (
                        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
                          {answer.trim() && (
                            <del className="text-[1.08rem] font-semibold opacity-85" lang="en">
                              {answer.trim()}
                            </del>
                          )}
                          <strong className="text-[1.45rem] leading-[1.2]" lang="en">
                            {word.term}
                          </strong>
                          {word.ipa && <span className="text-[1rem] opacity-90">({word.ipa})</span>}
                          <SpeakButton
                            text={word.term}
                            audio={word.audio}
                            iconOnly
                            size="sm"
                            label={ui('listen')}
                          />
                        </div>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="dark"
                      size="md"
                      disabled={checking || pointsError || learning.saving}
                      onClick={advance}
                      className="w-full justify-center gap-1.5 rounded-[0.45rem]"
                    >
                      {label('Tiếp', 'Next')}
                      <ChevronRight size={17} aria-hidden="true" />
                    </Button>
                  </div>
                )}
                <StudyScore
                  current={position + 1}
                  total={order.length}
                  correct={mode === 'typing' ? typingCorrect : quizCorrect}
                  answered={mode === 'typing' ? typingAnswered : quizAnswered}
                  questionLabel={ui('question', { current: position + 1, total: order.length })}
                  correctLabel={label('đúng', 'correct')}
                />
              </div>
            ) : mode === 'choice' || mode === 'fill' ? (
              <div
                key={`${mode}:${position}`}
                className="study-question-enter flex flex-1 flex-col px-[clamp(1rem,3vw,1.4rem)] pb-3"
              >
                <header
                  className={cx(
                    'flex flex-1 flex-col items-center justify-center px-4',
                    mode === 'fill' ? 'gap-[0.4rem] pt-1 pb-2' : 'gap-[0.35rem] pt-1 pb-2'
                  )}
                >
                  {mode === 'fill' ? (
                    <>
                      <h2
                        className="m-0 max-w-[55ch] text-[clamp(1.4rem,2.4vw,1.8rem)] leading-[1.45]"
                        lang="en"
                      >
                        {result === null ? (
                          displayedPrompt
                        ) : fillParts ? (
                          <>
                            {fillParts.before}
                            <span className="mx-0.5 inline-block rounded-[0.3rem] border-2 border-dashed border-[var(--app-answer-correct-edge)] bg-[var(--app-answer-correct-bg)] px-2 py-0.5 text-[var(--app-answer-correct-ink)]">
                              {fillParts.target}
                            </span>
                            {fillParts.after}
                          </>
                        ) : (
                          word.example
                        )}
                      </h2>
                      {word.translation && (
                        <p
                          className="m-0 max-w-[65ch] text-[1.08rem] italic text-ink-muted"
                          lang="vi"
                        >
                          {word.translation}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <h2
                        className="m-0 text-[clamp(2.25rem,4.2vw,3.15rem)] leading-[1.12]"
                        lang="en"
                      >
                        {word.term}
                      </h2>
                      <Badge
                        tone="outline"
                        size="md"
                        className="min-w-[2.2rem] px-3 py-0.5 text-[1rem]"
                      >
                        {formatPartOfSpeech(word.part)}
                      </Badge>
                      {word.ipa && (
                        <p className="mt-[0.1rem] mb-0 text-[1.2rem] leading-[1.3] text-ink-muted">
                          {word.ipa}
                        </p>
                      )}
                    </>
                  )}
                </header>
                <p
                  className={cx(
                    'm-0 mb-2 min-h-6 text-start text-[1rem] font-bold',
                    result === false
                      ? 'text-[var(--app-answer-incorrect-ink)]'
                      : 'text-[var(--app-answer-correct-ink)]'
                  )}
                  role="status"
                >
                  {choiceFeedback ?? '\u00A0'}
                </p>
                {result === false && selectedSource && (
                  <p className="m-0 mb-3 text-caption text-ink-muted" role="status">
                    {label('Bạn vừa chọn', 'You chose')}{' '}
                    <strong lang="en">{selectedSource.term}</strong> (
                    {formatPartOfSpeech(selectedSource.part ?? '')}: {selectedSource.meaning}) —{' '}
                    <strong lang="en">{word.term}</strong> ({formatPartOfSpeech(word.part)}):{' '}
                    {word.meaning}
                  </p>
                )}
                <div
                  className="grid grid-cols-1 gap-3.5 @[35rem]:grid-cols-2 @[35rem]:gap-x-4 @[35rem]:gap-y-3.5"
                  role="group"
                  aria-label={
                    mode === 'fill'
                      ? label('Chọn từ còn thiếu', 'Choose the missing word')
                      : label('Chọn nghĩa đúng', 'Choose the correct meaning')
                  }
                >
                  {options.map((option, index) => {
                    const correct = index === question.correctIndex;
                    const selected = answer === option;
                    const state =
                      result === null
                        ? undefined
                        : correct
                          ? selected
                            ? 'correct'
                            : 'missed'
                          : selected
                            ? 'incorrect'
                            : undefined;
                    return (
                      <AnswerOption
                        key={option}
                        index={index}
                        label={option}
                        lang={mode === 'fill' ? 'en' : 'vi'}
                        state={state}
                        disabled={result !== null}
                        correctLabel={ui('correct')}
                        incorrectLabel={ui('incorrect')}
                        onSelect={() => check(option)}
                      />
                    );
                  })}
                </div>
                {mode === 'fill' && (
                  <div
                    className="mt-2 grid min-h-6 grid-cols-1 text-start text-ui text-[var(--app-answer-correct-ink)] @[35rem]:grid-cols-2 @[35rem]:gap-x-4"
                    role="status"
                  >
                    {result !== null ? (
                      <div
                        className={cx(
                          'px-1',
                          question.correctIndex % 2 === 1 && '@[35rem]:col-start-2'
                        )}
                      >
                        {word.ipa && <span>({word.ipa}) </span>}
                        <strong lang="vi">{word.meaning}</strong>
                      </div>
                    ) : (
                      <span>{'\u00A0'}</span>
                    )}
                  </div>
                )}
                <div
                  className={cx(
                    'mb-1 flex min-h-[2.45rem] items-center justify-end',
                    mode === 'fill' ? 'mt-1' : 'mt-3'
                  )}
                >
                  {result !== null && (
                    <Button
                      type="button"
                      variant="dark"
                      size="sm"
                      disabled={checking || pointsError || learning.saving}
                      onClick={advance}
                      className="min-h-[2.4rem] gap-1 rounded-[0.45rem] px-3.5 shadow-none"
                    >
                      {label('Tiếp', 'Next')}
                      <ChevronRight size={16} aria-hidden="true" />
                    </Button>
                  )}
                </div>
                <StudyScore
                  current={position + 1}
                  total={order.length}
                  correct={quizCorrect}
                  answered={quizAnswered}
                  questionLabel={ui('question', { current: position + 1, total: order.length })}
                  correctLabel={label('đúng', 'correct')}
                />
              </div>
            ) : mode === 'flash' ? (
              <TopicFlashcard
                key={`${word.id ?? word.term}-${example}`}
                word={word}
                cover={cover}
                example={example}
                revealed={revealed}
                onFlip={flipCard}
                part={formatPartOfSpeech(word.part)}
                flipLabel={ui(revealed ? 'hideMeaning' : 'flipCard')}
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center px-4 pb-4">
                <Image
                  className="mx-auto mt-[0.2rem] mb-[0.75rem] block h-[8rem] w-[13.5rem] rounded-[0.75rem] border border-line object-cover"
                  src={wordImage(word, cover)}
                  alt=""
                  width={416}
                  height={234}
                  unoptimized
                />
                <div className="w-full px-4">
                  <h2 className="m-0 mb-3 text-[1.35rem] font-bold">
                    {label('Nghe và gõ từ bạn nghe được', 'Listen and type the word')}
                  </h2>
                  <form
                    className="flex flex-wrap items-center justify-center gap-[0.65rem]"
                    onSubmit={event => {
                      event.preventDefault();
                      check(answer);
                    }}
                  >
                    <input
                      aria-label={label('Câu trả lời', 'Your answer')}
                      lang="en"
                      autoComplete="off"
                      value={answer}
                      disabled={result !== null}
                      onChange={event => setAnswer(event.target.value)}
                      className="min-w-0 max-w-full rounded-[0.4rem] border-2 border-edge/45 bg-surface p-[0.55rem] font-inherit text-ink transition-[border-color,box-shadow] duration-150 focus:border-edge focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--app-edge)_10%,transparent)] focus:outline-none focus-visible:outline-none"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={!answer.trim() || result !== null}
                    >
                      {ui('checkAnswer')}
                    </Button>
                  </form>
                  <p className="mt-[0.7rem] mb-0 min-h-6" role="status">
                    {result !== null ? (
                      <>
                        {ui(result ? 'correct' : 'incorrect')} ·{' '}
                        <strong lang="en">{word.term}</strong> —{' '}
                        <span lang="vi">{word.meaning}</span>
                      </>
                    ) : (
                      '\u00A0'
                    )}
                  </p>
                </div>
              </div>
            )}
          </StudyShell>
        )}
      </StableContent>

      <StudyModeSwitcher
        className="vocab-study-mode-switcher"
        title={label('Chọn chế độ khác', 'Choose a study mode')}
        ariaLabel={label('Chọn chế độ học', 'Choose a study mode')}
        activeMode={mode}
        onSelect={changeMode}
        modes={modes.map(([id, icon, vi, english]) => ({
          id,
          icon,
          label: label(vi, english),
          disabled:
            dictationBusy ||
            checking ||
            pointsError ||
            learning.saving ||
            Boolean(learning.error) ||
            (id === 'fill' && !topic.words.some(item => fillPrompt(item))) ||
            (id === 'listening' && !topic.words.some(item => item.example.trim())),
        }))}
      />

      {autoplaySettingsOpen && (
        <AutoplaySettings
          initial={autoplayOptions}
          onClose={() => setAutoplaySettingsOpen(false)}
          onStart={(options: AutoplayOptions) => {
            setAutoplayOptions(options);
            setAutoplaySettingsOpen(false);
            setRevealed(false);
            setAutoplayError(false);
            setAutoplayCycle(current => current + 1);
            setAutomatic(true);
          }}
        />
      )}
    </section>
  );
}
