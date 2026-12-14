'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, Trophy, AlertTriangle } from 'lucide-react';
import { loadBossQuiz, checkBossQuiz, type BossQuiz, type BossAnswer, type BossResult } from '../lib/grammar-studio-api';
import { recordLessonBoss } from '../lib/grammar-progress';
import type { GrammarPattern } from '../lib/grammar-patterns';
import { useGrammarResource } from './use-grammar-resource';
import { GrammarQuestionInput, emptyQuestionDraft, type GrammarQuestionDraft } from './grammar-mixed-round';
import { usePreferences } from './preferences-provider';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { ProgressBar } from './ui/progress-bar';
import { ApiFeedback } from './api-feedback';

export function GrammarBossQuiz({
  lessonId,
  storageId,
  patterns,
  onClose,
  onReview,
}: {
  lessonId: string;
  storageId: string;
  patterns: GrammarPattern[];
  onClose: () => void;
  onReview: (index: number) => void;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const resource = useGrammarResource<BossQuiz>(lessonId, loadBossQuiz);
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, GrammarQuestionDraft>>({});
  const [result, setResult] = useState<BossResult>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<boolean>();
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const quiz = resource.data;
  const item = quiz?.items[index];
  const draft = item ? (drafts[item.id] ?? emptyQuestionDraft()) : emptyQuestionDraft();
  const full =
    !!quiz?.available &&
    quiz.coverage.patternCount === patterns.length &&
    quiz.coverage.coveredPatternCount === patterns.length &&
    quiz.coverage.itemsPerPattern === 2 &&
    quiz.coverage.missingPatternIds.length === 0 &&
    quiz.items.length === patterns.length * 2;

  function hasAnswer(id: string) {
    const entry = quiz?.items.find(i => i.id === id);
    const d = drafts[id];
    if (!entry || !d) return false;
    return entry.kind === 'tiles'
      ? d.tileIds.length > 0
      : entry.kind === 'error_spot'
        ? d.selectedIndex !== undefined && d.bounds[1] > d.bounds[0]
        : d.selectedIndex !== undefined;
  }

  async function submit() {
    if (!quiz || !full || request.current || !quiz.items.every(i => hasAnswer(i.id))) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(false);
    const answers: BossAnswer[] = quiz.items.map(i => {
      const d = drafts[i.id];
      return i.kind === 'mcq'
        ? { id: i.id, selectedIndex: d.selectedIndex }
        : i.kind === 'error_spot'
          ? { id: i.id, selectedIndex: d.selectedIndex, errorTokenStart: d.bounds[0], errorTokenEnd: d.bounds[1] }
          : { id: i.id, answer: d.tileIds.map(id => i.question.tokens.find(t => t.id === id)!.text).join(' ') };
    });
    try {
      const value = await checkBossQuiz(lessonId, quiz.version, answers, controller.signal);
      if (controller.signal.aborted) return;
      if (
        value.lessonId !== lessonId ||
        value.version !== quiz.version ||
        value.complete !== true ||
        value.total !== quiz.items.length ||
        !Number.isInteger(value.correct) ||
        value.correct < 0 ||
        value.correct > value.total ||
        value.byPattern.length !== patterns.length ||
        value.byPattern.some(
          p =>
            !patterns.some(pattern => pattern.apiId === p.patternId) ||
            p.total !== 2 ||
            !Number.isInteger(p.correct) ||
            p.correct < 0 ||
            p.correct > p.total,
        ) ||
        new Set(value.byPattern.map(p => p.patternId)).size !== patterns.length ||
        value.byPattern.reduce((sum, p) => sum + p.correct, 0) !== value.correct ||
        value.passed !== (value.correct / value.total >= 0.8)
      ) {
        throw Error('Invalid boss result');
      }
      setResult(value);
      if (value.passed) setSaved(recordLessonBoss(storageId, value));
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  if (!quiz) {
    return (
      <div className="grid gap-3">
        <Button size="sm" className="justify-self-start" onClick={onClose}>
          <ChevronLeft size={15} aria-hidden="true" />
          {en ? 'Back to lesson' : 'Về bài học'}
        </Button>
        <ApiFeedback error={resource.error} retry={resource.retry} />
      </div>
    );
  }

  if (!full) {
    return (
      <Card padding="lg" className="grid gap-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-warning/25 text-[var(--warning-text)]">
            <Trophy size={18} aria-hidden="true" />
          </span>
          <h2 className="m-0 text-section font-bold">{en ? 'Lesson Boss is being prepared' : 'Tổng ôn trộn mẫu đang được chuẩn bị'}</h2>
        </div>
        <p className="m-0 max-w-[60ch] text-ui leading-relaxed text-ink-muted">
          {en
            ? 'Every pattern needs two questions before this lesson can issue a completion stamp.'
            : 'Mỗi mẫu cần đủ hai câu hỏi trước khi bài này có thể cấp dấu hoàn thành.'}{' '}
          <strong className="tabular-nums text-ink">
            {quiz.coverage.coveredPatternCount}/{quiz.coverage.patternCount}
          </strong>
        </p>
        <Button size="sm" className="justify-self-start" onClick={onClose}>
          <ChevronLeft size={15} aria-hidden="true" />
          {en ? 'Back to lesson' : 'Về bài học'}
        </Button>
      </Card>
    );
  }

  if (result) {
    const pct = Math.round((result.correct / result.total) * 100);
    return (
      <Card padding="lg" className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="grid gap-1">
            <h2 className="m-0 text-page font-bold">
              {result.passed
                ? en
                  ? '♛ Lesson Boss cleared!'
                  : '♛ Đã vượt Tổng ôn trộn mẫu!'
                : en
                  ? 'One more step to mastery'
                  : 'Thêm một lượt để chắc hơn'}
            </h2>
            <p className="m-0 text-caption text-ink-muted">
              {result.passed
                ? saved
                  ? en
                    ? 'Server-checked. Stamp saved in this browser.'
                    : 'Máy chủ đã chấm. Đã lưu con dấu trên trình duyệt này.'
                  : en
                    ? 'Server-checked passing attempt.'
                    : 'Lượt đã vượt do máy chủ chấm.'
                : en
                  ? 'Server-checked. Revisit the patterns below and try again.'
                  : 'Máy chủ đã chấm. Ôn các mẫu bên dưới rồi thử lại nhé.'}
            </p>
          </div>
          <div
            className={`rounded-card border-2 px-4 py-2 text-center tabular-nums ${
              result.passed ? 'border-success bg-success/12 text-success' : 'border-warning bg-warning/15 text-ink'
            }`}
          >
            <strong className="block text-section leading-none">{pct}%</strong>
            <span className="text-xs font-semibold">
              {result.correct}/{result.total}
            </span>
          </div>
        </div>
        {saved === false && (
          <p role="alert" className="m-0 text-warning">
            {en ? 'Could not save the local stamp.' : 'Chưa lưu được con dấu trên trình duyệt.'}
          </p>
        )}
        <div className="grid gap-2.5">
          {result.byPattern.map(p => {
            const i = patterns.findIndex(x => x.apiId === p.patternId);
            const strong = p.correct === p.total;
            return (
              <div
                key={p.patternId}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-control border p-3.5 ${
                  strong ? 'border-success/30 bg-success/6' : 'border-warning/45 bg-warning/8'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{patterns[i].shortMeaning || patterns[i].formula}</span>
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold ${strong ? 'text-success' : 'text-[var(--warning-text)]'}`}>
                    {strong ? <Check size={12} aria-hidden="true" /> : <AlertTriangle size={12} aria-hidden="true" />}
                    {p.correct}/{p.total} · {strong ? (en ? 'Solid' : 'Vững') : en ? 'Needs review' : 'Cần ôn lại'}
                  </span>
                </div>
                <Button size="xs" onClick={() => onReview(i)}>
                  {en ? 'Review pattern' : 'Ôn mẫu này'}
                </Button>
              </div>
            );
          })}
        </div>
        <Button variant="primary" className="justify-self-start" onClick={onClose}>
          {en ? 'Back to lesson' : 'Về bài học'}
        </Button>
      </Card>
    );
  }

  return (
    <Card padding="lg" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-warning/25 text-[var(--warning-text)]">
            <Trophy size={16} aria-hidden="true" />
          </span>
          <h2 className="m-0 text-section font-bold">{en ? '★ Lesson Boss' : '★ Tổng ôn trộn mẫu'}</h2>
        </div>
        <Button size="xs" disabled={busy} onClick={onClose}>
          {en ? 'Back to lesson' : 'Về bài học'}
        </Button>
      </div>
      <p className="m-0 text-caption text-ink-muted">
        {en ? 'Pattern names stay hidden until the diagnosis.' : 'Tên mẫu sẽ được ẩn cho tới phần chẩn đoán.'}{' '}
        <strong className="tabular-nums text-ink">
          {index + 1}/{quiz.items.length}
        </strong>
      </p>
      <ProgressBar value={Object.keys(drafts).filter(hasAnswer).length} max={quiz.items.length} aria-label={en ? 'Boss quiz progress' : 'Tiến độ tổng ôn'} />
      {item && (
        <GrammarQuestionInput
          key={item.id}
          kind={item.kind}
          question={item.question}
          draft={draft}
          onChange={d => setDrafts(old => ({ ...old, [item.id]: d }))}
          disabled={busy}
          en={en}
        />
      )}
      <div className="flex flex-wrap justify-between gap-2">
        <Button disabled={busy || index === 0} onClick={() => setIndex(i => i - 1)}>
          {en ? 'Previous' : 'Câu trước'}
        </Button>
        {index < quiz.items.length - 1 ? (
          <Button variant="primary" disabled={busy || !item || !hasAnswer(item.id)} onClick={() => setIndex(i => i + 1)}>
            {en ? 'Next' : 'Câu tiếp'}
          </Button>
        ) : (
          <Button variant="primary" busy={busy} disabled={busy || !quiz.items.every(i => hasAnswer(i.id))} onClick={() => void submit()}>
            {en ? 'Submit quiz' : 'Nộp bài'}
          </Button>
        )}
      </div>
      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-control border border-danger/35 bg-danger/10 p-3 text-ui text-danger">
          <p className="m-0">
            {en
              ? 'Could not grade this version. Answers remain here; retry or reload an updated quiz.'
              : 'Chưa chấm được phiên bản này. Đáp án vẫn được giữ; thử lại hoặc tải lượt mới.'}
          </p>
          <Button
            size="xs"
            disabled={busy}
            onClick={() => {
              setIndex(0);
              setDrafts({});
              setResult(undefined);
              resource.retry();
            }}
          >
            {en ? 'Reload quiz' : 'Tải lượt mới'}
          </Button>
        </div>
      )}
    </Card>
  );
}
