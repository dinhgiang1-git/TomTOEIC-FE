import { ExamCatalogCard } from './exam-catalog-card';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, History } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Dialog } from './ui/dialog';
import { sampleTotals } from '../lib/sample-stats';
import { useProgress } from './progress-provider';
import { ExamSession, type Attempt, type Paper, storageKey, readAttempts } from './sample-exam';

const papers = [
  { id: 1, load: () => import('./sample-toeic.json').then(m => m.default) },
  { id: 2, load: () => import('./sample-toeic-2.json').then(m => m.default) },
  { id: 3, load: () => import('./sample-toeic-3.json').then(m => m.default) },
  { id: 4, load: () => import('./sample-toeic-4.json').then(m => m.default) },
  { id: 5, load: () => import('./sample-toeic-5.json').then(m => m.default) },
  { id: 6, load: () => import('./sample-toeic-6.json').then(m => m.default) },
  { id: 7, load: () => import('./sample-toeic-7.json').then(m => m.default) },
  { id: 8, load: () => import('./sample-toeic-8.json').then(m => m.default) },
  { id: 9, load: () => import('./sample-toeic-9.json').then(m => m.default) },
  { id: 10, load: () => import('./sample-toeic-10.json').then(m => m.default) },
].map(p => ({ ...p, title: 'Sample TOEIC Test ' + p.id }));

type Entry = (typeof papers)[number];
const partSizes = [6, 25, 39, 30, 30, 16, 54];

function SelectedPaper({ paper, en, start }: { paper: Entry; en: boolean; start: number }) {
  const [test, setTest] = useState<Paper>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    paper
      .load()
      .then(data => {
        if (live) setTest(data);
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [paper]);
  return (
    <>
      <Link
        className="inline-flex w-fit items-center gap-2 font-semibold text-link hover:underline"
        href="/thi-thu/"
      >
        <ArrowLeft size={17} />
        {en ? 'All tests' : 'Danh sách đề thi'}
      </Link>
      {test ? (
        <ExamSession en={en} test={test} title={paper.title} id={paper.id} start={start} />
      ) : error ? (
        <p role="alert">
          {en ? 'Unable to load test. Please reload.' : 'Không tải được đề. Hãy tải lại trang.'}
        </p>
      ) : (
        <p role="status">{en ? 'Loading test…' : 'Đang tải đề…'}</p>
      )}
    </>
  );
}

export function HistoryRow({
  title,
  time,
  status,
  tone,
  action,
  href,
  returnId,
}: {
  title: string;
  time: string;
  status: string;
  tone: 'done' | 'expired' | 'active';
  action: string;
  href: string;
  returnId?: string;
}) {
  const color =
    tone === 'active'
      ? 'text-link'
      : tone === 'expired'
        ? 'text-ink-muted'
        : 'text-[var(--app-answer-correct-ink)]';
  return (
    <li data-return-card={returnId} className="return-highlight-card">
      <Link
        href={href}
        prefetch={false}
        className="group flex items-center gap-2 px-3 py-3 text-ink no-underline transition-colors hover:bg-link/5 focus-visible:outline-offset-[-2px] sm:px-4"
      >
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="text-ui font-semibold leading-snug group-hover:text-link" title={title}>
            {title}
          </span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-ink-muted">
            <span>{time}</span>
            <span className={'inline-flex items-center gap-1.5 font-medium ' + color}>
              <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
              {status}
            </span>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-link/5 px-2 py-1.5 text-caption font-semibold text-link group-hover:bg-link/10">
          {action}
          <ArrowRight size={13} aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}

export function SampleCatalog({
  en,
  children,
  catalog,
  serverEmpty,
}: {
  en: boolean;
  children: ReactNode;
  catalog: ReactNode;
  serverEmpty: boolean;
}) {
  const params = useSearchParams();
  const historyTitle = useId();
  const [historyOpen, setHistoryOpen] = useState(false);
  useEffect(() => {
    setHistoryOpen(false);
  }, [params]);
  const paper = papers.find(p => String(p.id) === params.get('sample'));
  const start = Number(params.get('attempt'));
  const { user } = useProgress();
  const t = (vi: string, english: string) => (en ? english : vi);
  const [filter, setFilter] = useState(0);
  const [saved, setSaved] = useState<Record<number, Attempt[]>>({});
  const [totals, setTotals] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (paper) return;
    const controller = new AbortController();
    const acknowledged = new Set<string>();
    let syncing = false;
    async function refresh() {
      const next: Record<number, Attempt[]> = {};
      let error = false;
      for (const p of papers) {
        try {
          next[p.id] = readAttempts(storageKey(p.id, user?.id));
        } catch {
          error = true;
        }
      }
      setSaved(next);
      setFailed(error);
      if (syncing || !user?.id) return;
      syncing = true;
      const pending = papers.flatMap(p =>
        (next[p.id] ?? [])
          .filter(a => !acknowledged.has(p.id + ':' + a.start))
          .map(a => ({ paper: p.id, start: a.start }))
      );
      try {
        const values = await sampleTotals(pending, controller.signal);
        if (!controller.signal.aborted) {
          setTotals(values);
          pending.forEach(a => acknowledged.add(a.paper + ':' + a.start));
        }
      } catch {
        if (!controller.signal.aborted) setTotals(null);
      } finally {
        syncing = false;
      }
    }
    refresh();
    window.addEventListener('storage', refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      controller.abort();
      window.removeEventListener('storage', refresh);
      clearInterval(timer);
    };
  }, [paper, user?.id]);

  if (paper)
    return <SelectedPaper key={paper.id + ':' + start} paper={paper} en={en} start={start} />;

  const labels = [
    t('Tất cả', 'All'),
    t('Đang làm', 'In progress'),
    t('Đã làm', 'Completed'),
    t('Chưa làm', 'New'),
  ];
  const rows = papers.map(p => {
    const records = saved[p.id] ?? [];
    const draft = records.find(a => !a.done);
    return { ...p, records, draft, status: draft ? 1 : records.length ? 2 : 3 };
  });
  const visible = rows.filter(p => !filter || p.status === filter);
  const history = rows
    .flatMap(p => p.records.map(a => ({ p, a })))
    .sort((x, y) => y.a.start - x.a.start);
  return (
    <>
      <section aria-labelledby="sample-toeic-title" className="@container grid min-w-0 gap-4">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-2 border-b border-line">
          <h2 id="sample-toeic-title" className="m-0 text-section font-bold">
            Sample TOEIC
          </h2>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setHistoryOpen(true)}
            className="col-start-2 row-start-1 inline-flex min-h-9 cursor-pointer items-center justify-self-end gap-1.5 rounded-full border border-edge/20 bg-surface px-3 text-caption font-semibold text-link transition-colors hover:border-link/50 hover:bg-link/5 "
          >
            <History size={16} aria-hidden="true" />
            {t('Lịch sử', 'History')}
          </button>
          <div
            role="group"
            aria-label={t('Lọc theo trạng thái', 'Filter by status')}
            className="col-span-2 flex flex-wrap justify-between gap-x-1 @min-[36rem]:col-span-1 @min-[36rem]:col-start-1 @min-[36rem]:row-start-2 @min-[28rem]:justify-start @min-[28rem]:gap-x-6"
          >
            {labels.map((label, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={filter === i}
                onClick={() => setFilter(i)}
                className="-mb-px inline-flex min-h-10 cursor-pointer items-center gap-1.5 border-0 border-b-2 border-transparent bg-transparent px-0 text-caption @min-[28rem]:text-ui font-semibold text-ink-muted transition-colors hover:text-link aria-pressed:border-link aria-pressed:text-link"
              >
                {label}
                <span
                  className={
                    'hidden rounded-full px-1.5 text-xs tabular-nums @min-[24rem]:inline ' +
                    (filter === i ? 'bg-link/10' : 'bg-surface-muted')
                  }
                >
                  {i ? rows.filter(p => p.status === i).length : rows.length}
                </span>
              </button>
            ))}
          </div>
        </div>
        {failed && (
          <p role="alert">
            {t('Không đọc được một số lượt đã lưu.', 'Some saved attempts are unavailable.')}
          </p>
        )}
        <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 @min-[31rem]:grid-cols-2 @min-[48rem]:grid-cols-3 @min-[68rem]:grid-cols-4">
          {visible.map(p => {
            const answered = Object.keys(p.draft?.answers ?? {}).length;
            const total = p.draft?.parts.reduce((sum, part) => sum + partSizes[part - 1], 0) ?? 0;
            const result = p.records[0]?.result;
            const details = p.draft ? answered + '/' + total + t(' câu', ' answered') : result;
            const active = Boolean(p.draft);
            return (
              <li key={p.id} className="notebook-card-hit min-w-0">
                <ExamCatalogCard
                  collection="Sample TOEIC"
                  title={t('Đề', 'Test') + ' ' + String(p.id).padStart(2, '0')}
                  number={p.id}
                  minutes={120}
                  questions={200}
                  en={en}
                  attempts={
                    totals
                      ? (totals[p.id] ?? 0).toLocaleString(en ? 'en-US' : 'vi-VN') +
                        t(' lượt làm bài', ' attempts')
                      : t('Đang cập nhật lượt làm', 'Updating attempt count')
                  }
                  status={labels[p.status]}
                  active={active}
                  completed={p.status === 2}
                  details={
                    details ? (
                      <>
                        {details}
                        {active && answered > 0 && total > 0 && (
                          <span
                            aria-hidden="true"
                            className="h-1 w-10 overflow-hidden rounded-full bg-link/10"
                          >
                            <span
                              className="block h-full rounded-full bg-link"
                              style={{ width: (answered / total) * 100 + '%' }}
                            />
                          </span>
                        )}
                      </>
                    ) : undefined
                  }
                  action={t('Chọn chế độ', 'Choose mode')}
                  href={'/thi-thu/?sample=' + p.id}
                  returnId={'sample:' + p.id}
                />
              </li>
            );
          })}
          {!visible.length && (
            <li className="col-span-full p-6 text-center text-ink-muted">
              {t('Không có đề phù hợp.', 'No matching tests.')}
            </li>
          )}
        </ul>
      </section>
      {catalog}
      <Dialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        closeLabel={t('Đóng', 'Close')}
        ariaLabelledBy={historyTitle}
        className="p-0"
      >
        <h2
          id={historyTitle}
          className="m-0 flex items-center gap-2 border-b border-line py-4 pl-4 pr-14 text-lg font-bold"
        >
          <History size={20} className="text-link" aria-hidden="true" />
          {t('Lịch sử làm bài', 'Test history')}
        </h2>
        <ol className="notebook-scroll m-0 max-h-[min(55dvh,26rem)] list-none divide-y divide-line overflow-y-auto overscroll-contain p-0">
          {history.map(({ p, a }) => (
            <HistoryRow
              key={p.id + ':' + a.start}
              title={
                p.title + (a.parts.length === 7 ? ' · Full Test' : ' · Part ' + a.parts.join(', '))
              }
              time={new Date(a.start).toLocaleString(en ? 'en-GB' : 'vi-VN', {
                day: '2-digit',
                month: '2-digit',
                year: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })}
              status={a.done ? (a.result ?? labels[2]) : labels[1]}
              tone={a.done ? 'done' : 'active'}
              href={'/thi-thu/?sample=' + p.id + '&attempt=' + a.start}
              action={a.done ? t('Xem lại', 'Review') : t('Tiếp tục', 'Resume')}
            />
          ))}
          {children}
          {!history.length && serverEmpty && (
            <li className="px-4 py-6 text-center text-caption text-ink-muted">
              {t('Chưa có lượt làm bài.', 'No attempts yet.')}
            </li>
          )}
        </ol>
      </Dialog>
    </>
  );
}
