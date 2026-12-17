'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { sentenceTokens, sentenceDistractors, matchesTileSequence } from '../lib/grammar-studio';
import { shuffledWithSeed } from '../lib/distractor-engine';
import type { GrammarLearningContent } from '../lib/grammar-learning';
import type { PracticeProgress } from '../lib/grammar-progress';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ProgressBar } from './ui/progress-bar';
import { RoundCelebration } from './study/round-celebration';
import { useStudyCombo } from './study/use-study-combo';
import { ComboPill } from './study/combo-pill';
import { useAnswerFeedback } from './study/use-answer-feedback';
import { ignoreStudyShortcut, isStudyTextInput, isStudyControl } from '../lib/study-keyboard';
export function GrammarSentenceBuilder({
  content,
  active = true,
  onPracticeProgress,
}: {
  content: GrammarLearningContent;
  active?: boolean;
  onPracticeProgress?: (p: PracticeProgress) => void;
}) {
  const { preferences } = usePreferences(),
    en = preferences.language === 'en';
  const exercises = content.exercisesByDirection?.['vi-en'] ?? content.exercises;
  const [index, setIndex] = useState(0),
    [selected, setSelected] = useState<number[]>([]),
    [result, setResult] = useState<boolean>(),
    [answers, setAnswers] = useState<Record<number, boolean>>({}),
    [filter, setFilter] = useState('');
  const locked = useRef(false),
    combo = useStudyCombo(),
    feedback = useAnswerFeedback();
  const q = exercises[index],
    tokens = sentenceTokens(q?.english ?? '');
  const bank = useMemo(() => {
    const words = sentenceTokens(q?.english ?? '');
    return shuffledWithSeed(
      [...words, ...sentenceDistractors(words)].map((text, id) => ({ text, id })),
      `${q?.exerciseId ?? q?.english}:tiles`
    );
  }, [q]);
  const used = new Set(selected),
    assembled = selected.map(id => bank.find(t => t.id === id)!.text);
  function choose(id: number) {
    if (!active || locked.current || used.has(id)) return;
    setSelected(ids => [...ids, id]);
    setFilter('');
  }
  function check() {
    if (!q || !active || locked.current || !selected.length) return;
    locked.current = true;
    const correct = matchesTileSequence(assembled, tokens),
      next = { ...answers, [index]: correct };
    setAnswers(next);
    setResult(correct);
    const value = combo.record(correct, String(index));
    feedback.play(correct, value.streak);
    onPracticeProgress?.({
      answered: Object.keys(next).length,
      graded: Object.keys(next).length,
      correct: Object.values(next).filter(Boolean).length,
      total: exercises.length,
    });
  }
  function next() {
    if (!locked.current) return;
    feedback.stop();
    setIndex(i => i + 1);
    setSelected([]);
    setResult(undefined);
    setFilter('');
    locked.current = false;
  }
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (
        !active ||
        ignoreStudyShortcut(e) ||
        isStudyTextInput(e.target) ||
        isStudyControl(e.target) ||
        e.repeat
      )
        return;
      if (/^[1-9]$/.test(e.key) && result === undefined) {
        const tile = bank.filter(t => !used.has(t.id))[Number(e.key) - 1];
        if (tile) {
          e.preventDefault();
          choose(tile.id);
        }
      } else if (e.key === 'Backspace' && result === undefined) {
        e.preventDefault();
        setSelected(ids => ids.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (result === undefined) check();
        else next();
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  });
  if (!q)
    return (
      <RoundCelebration
        total={exercises.length}
        answered={Object.keys(answers).length}
        correct={Object.values(answers).filter(Boolean).length}
        completed={exercises.length > 0 && Object.keys(answers).length === exercises.length}
        bestStreak={combo.bestStreak}
        description={
          en ? 'You reconstructed the source sentences.' : 'Bạn đã luyện dựng lại các câu mẫu.'
        }
        actions={
          <Button
            onClick={() => {
              setIndex(0);
              setAnswers({});
              setSelected([]);
              setResult(undefined);
              locked.current = false;
              combo.reset();
            }}
          >
            {en ? 'Practise again' : 'Luyện lại'}
          </Button>
        }
      />
    );
  return (
    <Card padding="lg" className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-section font-bold">{en ? 'Build the sentence' : 'Ghép câu'}</h2>
        <ComboPill combo={combo} en={en} />
      </div>
      <ProgressBar
        value={Object.keys(answers).length}
        max={exercises.length}
        aria-label={en ? 'Sentence progress' : 'Tiến độ ghép câu'}
      />
      <p className="m-0 text-caption text-ink-muted">
        {index + 1}/{exercises.length} ·{' '}
        {en
          ? 'Reconstruct the source sentence; unused tiles may remain.'
          : 'Dựng lại câu mẫu; có thể có mảnh từ không dùng.'}
      </p>
      <p lang="vi" className="m-0 text-learning font-semibold">
        {q.vietnamese}
      </p>
      <div
        className="flex min-h-24 flex-wrap content-start gap-2 rounded-control border border-dashed border-link/40 bg-accent/20 p-3"
        aria-label={en ? 'Your sentence' : 'Câu của bạn'}
      >
        {selected.length ? (
          selected.map((id, i) => (
            <Button
              key={id}
              size="xs"
              disabled={result !== undefined}
              onClick={() => setSelected(ids => ids.filter((_, j) => j !== i))}
            >
              {bank.find(t => t.id === id)!.text}
            </Button>
          ))
        ) : (
          <span className="text-ink-muted">
            {en ? 'Choose words below…' : 'Chọn các mảnh từ bên dưới…'}
          </span>
        )}
      </div>
      <label className="grid gap-1 text-caption">
        {en ? 'Find a tile' : 'Tìm mảnh từ'}
        <input
          value={filter}
          disabled={result !== undefined}
          onChange={e => setFilter(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const t = bank.find(
                t => !used.has(t.id) && t.text.toLowerCase().startsWith(filter.toLowerCase())
              );
              if (t) choose(t.id);
            }
          }}
          className="rounded-control border border-line bg-surface p-2 text-ui"
        />
      </label>
      <div className="flex min-h-24 flex-wrap content-start gap-2">
        {bank
          .filter(t => !used.has(t.id) && t.text.toLowerCase().startsWith(filter.toLowerCase()))
          .map(t => (
            <Button
              key={t.id}
              size="sm"
              disabled={result !== undefined || !active}
              onClick={() => choose(t.id)}
            >
              {t.text}
            </Button>
          ))}
      </div>
      <div className="min-h-16" aria-live="polite">
        {result !== undefined && (
          <>
            <strong className={result ? 'text-success' : 'text-warning'}>
              {result
                ? en
                  ? 'Matches the source sentence!'
                  : 'Khớp câu mẫu rồi!'
                : en
                  ? 'Compare with the source sentence'
                  : 'Đối chiếu lại câu mẫu nhé'}
            </strong>
            {!result && (
              <p lang="en" className="mb-0 mt-1 text-learning">
                {q.english}
              </p>
            )}
          </>
        )}
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <Button disabled={!selected.length || result !== undefined} onClick={() => setSelected([])}>
          {en ? 'Clear' : 'Xóa lựa chọn'}
        </Button>
        <Button
          variant="primary"
          disabled={!active || (!selected.length && result === undefined)}
          onClick={result === undefined ? check : next}
        >
          {result === undefined ? (en ? 'Check' : 'Kiểm tra') : en ? 'Next' : 'Tiếp'}
        </Button>
      </div>
    </Card>
  );
}
