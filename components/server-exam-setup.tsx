'use client';
import { usePremiumPrompt } from './premium-prompt';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen, Clock3, Headphones, Users } from 'lucide-react';
import { loadExamSetup, startExam, type ExamAttemptMode, type ExamSetup } from '../lib/exam-api';
import { reviewId } from '../lib/grammar-studio-api';
import { Button } from './ui/button';
import { DropdownSelect } from './ui/dropdown-select';
import { PanelSkeleton } from './ui/loading-skeleton';
import { ExamDiscussion } from './exam-discussion';

const names = [
  'Photographs',
  'Question–Response',
  'Conversations',
  'Talks',
  'Incomplete Sentences',
  'Text Completion',
  'Reading Comprehension',
];

export function ServerExamSetup({ slug, en }: { slug: string; en: boolean }) {
  const router = useRouter();
  const promptPremium = usePremiumPrompt();
  const [exam, setExam] = useState<ExamSetup>();
  const [mode, setMode] = useState<ExamAttemptMode>('full');
  const [parts, setParts] = useState<number[]>([]);
  const [minutes, setMinutes] = useState(120);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [startError, setStartError] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const job = useRef<{ options: string; id: string } | null>(null);
  const request = useRef<AbortController | null>(null);
  const t = (vi: string, english: string) => (en ? english : vi);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(false);
    loadExamSetup(slug, controller.signal)
      .then(value => {
        if (controller.signal.aborted) return;
        setExam(value);
        setMode('full');
        setParts(value.parts.map(p => p.part));
        setMinutes(value.durationMinutes);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [slug, revision]);
  useEffect(() => () => request.current?.abort(), []);

  async function start() {
    if (lock.current || !exam || !parts.length) return;
    lock.current = true;
    setBusy(true);
    setStartError(false);
    const options = { parts, durationMinutes: minutes, mode, newAttempt: true };
    const key = JSON.stringify(options);
    if (job.current?.options !== key) job.current = { options: key, id: reviewId() };
    const controller = new AbortController();
    request.current = controller;
    try {
      const attempt = await startExam(slug, job.current.id, controller.signal, options);
      if (!controller.signal.aborted)
        router.push('/thi-thu/lam-bai/?attempt=' + encodeURIComponent(attempt.id));
    } catch {
      if (!controller.signal.aborted) setStartError(true);
    } finally {
      lock.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const count =
    exam?.parts.reduce((total, p) => total + (parts.includes(p.part) ? p.questionCount : 0), 0) ??
    0;
  return (
    <div className="grid gap-4">
      <Link
        href="/thi-thu/"
        className="inline-flex w-fit items-center gap-2 font-semibold text-link hover:underline"
      >
        <ArrowLeft size={17} />
        {t('Danh sách đề thi', 'All tests')}
      </Link>
      {loadError ? (
        <div role="alert" className="grid justify-items-start gap-2">
          <p className="m-0">
            {t('Chưa tải được cấu hình đề thi.', 'Could not load test options.')}
          </p>
          <Button onClick={() => setRevision(n => n + 1)}>{t('Thử lại', 'Retry')}</Button>
        </div>
      ) : !exam ? (
        <PanelSkeleton label={t('Đang tải đề thi…', 'Loading test…')} />
      ) : (
        <section className="grid gap-5 rounded-card border-2 border-edge/60 bg-surface p-4 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-section font-bold">{exam.title}</h2>
            <span className="inline-flex items-center gap-1.5 text-caption text-ink-muted">
              <Users size={16} />
              {exam.totalAttemptCount.toLocaleString(en ? 'en-US' : 'vi-VN')}{' '}
              {t('lượt làm bài', 'attempts')}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: 'parts' as const,
                label: t('Làm theo Part', 'By Parts'),
                selected: [] as number[],
                minutes: null as number | null,
                disabled: !exam.parts.length,
              },
              {
                id: 'full' as const,
                label: 'Full Test',
                selected: exam.parts.map(p => p.part),
                minutes: exam.durationMinutes,
                disabled: !exam.parts.length,
              },
              {
                id: 'listening' as const,
                label: 'Listening',
                selected: exam.parts.filter(p => p.part <= 4).map(p => p.part),
                minutes: 45,
                disabled: !exam.parts.some(p => p.part <= 4),
              },
              {
                id: 'reading' as const,
                label: 'Reading',
                selected: exam.parts.filter(p => p.part >= 5).map(p => p.part),
                minutes: 75,
                disabled: !exam.parts.some(p => p.part >= 5),
              },
            ].map(tab => (
              <Button
                key={tab.id}
                pressed={mode === tab.id}
                disabled={busy || tab.disabled}
                variant={mode === tab.id ? 'primary' : 'secondary'}
                onClick={() => {
                  setMode(tab.id);
                  setParts(tab.selected);
                  if (tab.minutes !== null) setMinutes(tab.minutes);
                }}
              >
                {tab.label}
              </Button>
            ))}
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {[Headphones, BookOpen].map((Icon, index) => (
              <div key={index} className="grid content-start gap-2">
                <h3 className="m-0 mb-1 flex items-center gap-2 text-base font-semibold text-link">
                  <Icon size={19} />
                  {index ? 'Reading' : 'Listening'}
                </h3>
                {exam.parts
                  .filter(p => (index ? p.part >= 5 : p.part <= 4))
                  .map(p => {
                    const locked = mode === 'full';
                    return (
                      <label
                        key={p.part}
                        className={
                          'flex items-center gap-3 rounded-xl border p-3 ' +
                          (locked ? 'cursor-not-allowed ' : 'cursor-pointer ') +
                          (parts.includes(p.part) ? 'border-link/60 bg-link/5' : 'border-line')
                        }
                      >
                        <input
                          type="checkbox"
                          className={
                            'size-4' +
                            (locked
                              ? ' cursor-not-allowed accent-neutral-500 grayscale opacity-60'
                              : '')
                          }
                          checked={parts.includes(p.part)}
                          disabled={busy || locked}
                          onChange={() => {
                            if (locked) return;
                            setMode('parts');
                            setParts(prev =>
                              prev.includes(p.part)
                                ? prev.filter(n => n !== p.part)
                                : [...prev, p.part].sort((a, b) => a - b)
                            );
                          }}
                        />
                        <strong className="whitespace-nowrap">Part {p.part}</strong>
                        <span className="flex-1 text-ui">{names[p.part - 1]}</span>
                        <span className="text-caption tabular-nums text-ink-muted">
                          {p.questionCount}
                        </span>
                      </label>
                    );
                  })}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <strong>
              {parts.length} Part · {count} {t('câu', 'questions')}
            </strong>
            <div className="flex items-center gap-2">
              <Clock3 size={18} className="text-link" />
              <DropdownSelect
                ariaLabel={t('Thời gian làm bài', 'Time limit')}
                value={String(minutes)}
                disabled={busy}
                onChange={value => setMinutes(Number(value))}
                className="w-40"
                options={[5, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150].map(n => ({
                  value: String(n),
                  label: n + t(' phút', ' min'),
                }))}
              />
            </div>
            {exam.currentAttempt && (
              <Link
                href={'/thi-thu/lam-bai/?attempt=' + encodeURIComponent(exam.currentAttempt.id)}
                className="rounded-control border border-edge/35 px-3 py-2 text-ui font-semibold text-link"
              >
                {t('Tiếp tục', 'Resume')} · {exam.currentAttempt.answeredCount}/
                {exam.currentAttempt.questionCount}
              </Link>
            )}
            {exam.locked ? (
              <Link
                aria-haspopup="dialog"
                onClick={event =>
                  promptPremium('exam', exam.title, event, {
                    contentId: slug,
                    onUnlocked: () => setRevision(r => r + 1),
                  })
                }
                href="/nang-cap/?from=exam"
                className="font-semibold text-link"
              >
                {t('Mở khóa đề', 'Unlock test')}
              </Link>
            ) : (
              <Button
                variant="primary"
                busy={busy}
                disabled={busy || !count}
                onClick={() => void start()}
              >
                {busy
                  ? t('Đang mở…', 'Opening…')
                  : exam.currentAttempt
                    ? t('Làm bài mới', 'New attempt')
                    : t('Bắt đầu', 'Start')}
                <ArrowRight size={16} />
              </Button>
            )}
          </div>
          {startError && (
            <p role="alert" className="m-0 text-ui text-ink-muted">
              {t(
                'Chưa mở được lượt thi. Bấm lại để thử lại.',
                'Could not open the attempt. Please retry.'
              )}
            </p>
          )}
        </section>
      )}
      {exam && !loadError && <ExamDiscussion paper={slug} en={en} />}
    </div>
  );
}
