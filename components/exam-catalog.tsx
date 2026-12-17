'use client';

import { ExamIcon } from './ui/page-icons';
import { ExamCatalogCard } from './exam-catalog-card';
import { groupExamCollections } from '../lib/exam-collections';
import { ServerExamSetup } from './server-exam-setup';
import { SampleCatalog, HistoryRow } from './sample-catalog';
import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  examEstimatedScore,
  examTypeLabel,
  loadCurrentExam,
  loadExamCatalog,
  loadExamHistory,
  startExam,
  type ExamHistory,
  type ExamSummary,
  type ExamType,
} from '../lib/exam-api';
import { cx } from '../lib/ui-variants';
import { examCatalogState } from '../lib/exam-navigation';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ReturnHighlight } from './return-highlight';
import { rememberReturnedCard } from '../lib/return-highlight';
import { Button } from './ui/button';
import { ListSkeleton, PanelSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';
import { usePageTitle } from './ui-text';

const seededExamSlugs = new Set(['toeic-mini-1', 'toeic-mini-2']);

export function ExamCatalog() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const login = useAuthModal();
  const en = preferences.language === 'en';
  const params = useSearchParams();
  const requested = params.get('test');
  usePageTitle(en ? 'Practice tests' : 'Thi thử');
  return (
    <PageContainer className="grid gap-5 py-4">
      <header>
        <p className="m-0 text-caption font-semibold text-link">
          {en ? 'Mock Exams' : 'Luyện đề TOEIC'}
        </p>
        <h1 className="mb-0 mt-1 flex items-center gap-3 text-page font-bold">
          <ExamIcon />
          {en ? 'Practice tests' : 'Thi thử'}
        </h1>
        <p className="mb-0 mt-2 text-ui text-ink-muted">
          {params.has('sample') || params.has('test')
            ? en
              ? 'Choose your sections and time limit.'
              : 'Chọn phần thi và thời gian làm bài.'
            : en
              ? 'Select a test to set your sections and time limit.'
              : 'Chọn một đề để thiết lập phần thi và thời gian làm bài.'}
        </p>
      </header>
      {!ready ? (
        <PanelSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} />
      ) : !user ? (
        <Card>
          <h2 className="m-0 text-section font-bold">
            {en ? 'Keep your test history' : 'Lưu lại các lượt làm bài'}
          </h2>
          <p className="text-ui text-ink-muted">
            {en
              ? 'Sign in to view available tests and save your answers.'
              : 'Đăng nhập để xem đề đang mở và lưu đáp án trên tài khoản.'}
          </p>
          <Button variant="primary" onClick={login}>
            {en ? 'Sign in' : 'Đăng nhập'}
          </Button>
        </Card>
      ) : (
        <PrivateCatalog key={user.id} en={en} requested={requested} />
      )}
    </PageContainer>
  );
}

function PrivateCatalog({ en, requested }: { en: boolean; requested: string | null }) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const router = useRouter();
  const [items, setItems] = useState<ExamSummary[] | null>(null);
  const [history, setHistory] = useState<ExamHistory[] | null>(null);
  const [filterType, setFilterType] = useState<'' | ExamType>('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [startError, setStartError] = useState(false);
  const job = useRef<{ slug: string; requestId: string } | null>(null);
  const request = useRef<AbortController | null>(null);
  const lock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    setHistoryError(false);
    loadExamCatalog(controller.signal)
      .then(value => {
        if (!controller.signal.aborted)
          setItems(value.items.filter(item => !seededExamSlugs.has(item.slug)));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    loadExamHistory(controller.signal)
      .then(value => {
        if (!controller.signal.aborted)
          setHistory(value.items.filter(item => !seededExamSlugs.has(item.testSlug)));
      })
      .catch(() => {
        if (!controller.signal.aborted) setHistoryError(true);
      });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => () => request.current?.abort(), []);

  async function open(exam: ExamSummary) {
    if (exam.locked || lock.current) return;
    lock.current = true;
    setOpening(exam.slug);
    setStartError(false);
    const controller = new AbortController();
    request.current = controller;
    try {
      const current = await loadCurrentExam(exam.slug, controller.signal);
      if (controller.signal.aborted) return;
      if (!job.current || job.current.slug !== exam.slug)
        job.current = { slug: exam.slug, requestId: crypto.randomUUID() };
      const attempt =
        current.attempt ?? (await startExam(exam.slug, job.current.requestId, controller.signal));
      if (!controller.signal.aborted) {
        rememberReturnedCard('exams', 'exam:' + exam.id);
        router.push('/thi-thu/lam-bai/?attempt=' + encodeURIComponent(attempt.id));
      }
    } catch {
      if (!controller.signal.aborted) setStartError(true);
    } finally {
      if (!controller.signal.aborted) {
        lock.current = false;
        setOpening(null);
      }
    }
  }

  const date = (value: string) =>
    new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(value));

  const inProgressBySlug = useMemo(() => {
    const set = new Set<string>();
    for (const row of history ?? []) {
      if (row.status === 'IN_PROGRESS') set.add(row.testSlug);
    }
    return set;
  }, [history]);

  const availableTypes = useMemo(() => {
    const order: ExamType[] = ['FULL_TEST', 'MINI_TEST', 'PART_DRILL'];
    const counts = new Map<ExamType, number>();
    for (const item of items ?? []) counts.set(item.testType, (counts.get(item.testType) ?? 0) + 1);
    return order.map(type => ({ type, count: counts.get(type) ?? 0 }));
  }, [items]);

  const shown = useMemo(() => {
    if (!items) return null;
    if (requested) return items.filter(item => item.slug === requested);
    if (filterType) return items.filter(item => item.testType === filterType);
    return items;
  }, [items, requested, filterType]);

  const collections = useMemo(() => groupExamCollections(shown ?? []), [shown]);

  const selected = requested ? items?.find(item => item.slug === requested) : undefined;
  if (selected?.testType === 'FULL_TEST')
    return <ServerExamSetup key={selected.slug} slug={selected.slug} en={en} />;

  return (
    <ReturnHighlight scope="exams" className="contents">
      <SampleCatalog
        en={en}
        serverEmpty={!historyError && history?.length === 0}
        catalog={
          <section
            aria-labelledby="toeic-lr-collection-title"
            className="@container grid min-w-0 gap-4 border-t border-line pt-6"
          >
            {requested && (
              <p className="m-0 text-ui text-ink-muted">
                {t('Đề được chọn từ lộ trình.', 'Test selected from your learning plan')}{' '}
                <Link href="/thi-thu/" className="text-link underline underline-offset-4">
                  {t('Xem mọi đề', 'View all tests')}
                </Link>
              </p>
            )}

            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 id="toeic-lr-collection-title" className="m-0 text-section font-bold">
                    {t('Bộ đề TOEIC', 'TOEIC test collections')}
                  </h2>
                  {shown && shown.length > 0 && (
                    <span className="inline-flex min-h-6 items-center rounded-full border border-edge/20 bg-surface px-2.5 text-caption font-bold tabular-nums text-ink-muted">
                      {shown.length}
                    </span>
                  )}
                </div>
                <Button
                  size="sm"
                  disabled={loading || Boolean(opening)}
                  onClick={() => setRevision(value => value + 1)}
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  {t('Làm mới', 'Refresh')}
                </Button>
              </div>

              {!requested && availableTypes.filter(item => item.count > 0).length > 1 && (
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label={t('Lọc theo loại đề', 'Filter by test type')}
                >
                  <button
                    type="button"
                    aria-pressed={filterType === ''}
                    onClick={() => setFilterType('')}
                    className={cx(
                      'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:cursor-default disabled:opacity-50',
                      filterType === ''
                        ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                        : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
                    )}
                  >
                    <span>{t('Tất cả', 'All')}</span>
                    <span className="opacity-75 tabular-nums">{items?.length ?? 0}</span>
                  </button>
                  {availableTypes.map(({ type, count }) => (
                    <button
                      key={type}
                      type="button"
                      disabled={count === 0}
                      aria-pressed={filterType === type}
                      onClick={() => setFilterType(type)}
                      className={cx(
                        'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:cursor-default disabled:opacity-50',
                        filterType === type
                          ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                          : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
                      )}
                    >
                      <span>
                        {type === 'FULL_TEST' ? 'Full Test · 200' : examTypeLabel(type, en)}
                      </span>
                      <span className="opacity-75 tabular-nums">{count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {error && (
              <p role="alert" className="m-0 text-ui text-ink-muted">
                {t(
                  'Chưa tải được danh sách mới nhất. Hãy thử làm mới.',
                  'The latest catalog could not load. Please refresh.'
                )}
              </p>
            )}

            <StableContent pending={loading && !error}>
              {!items ? (
                loading ? (
                  <ListSkeleton
                    kind="cards"
                    count={2}
                    label={t('Đang tải danh sách…', 'Loading catalog…')}
                  />
                ) : (
                  <Card className="min-h-64">
                    <p role="status">
                      {loading
                        ? t('Đang tải đề…', 'Loading tests…')
                        : t('Danh sách đề chưa khả dụng.', 'Test catalog is unavailable.')}
                    </p>
                  </Card>
                )
              ) : shown?.length === 0 ? (
                <Card className="grid min-h-64 content-center gap-3">
                  <h3 className="m-0 text-section font-bold">
                    {requested
                      ? t('Đề được chọn chưa khả dụng', 'The selected test is unavailable')
                      : t('Đề thi đang được chuẩn bị', 'Test content is being prepared')}
                  </h3>
                  <p className="m-0 text-ui text-ink-muted">
                    {requested
                      ? t(
                          'Hãy chọn đề khác hoặc làm mới lộ trình. Không có bài được tự mở.',
                          'Choose another test or refresh your plan. No attempt has been started.'
                        )
                      : t(
                          'Đề sẽ xuất hiện khi quản trị viên nhập nội dung có quyền sử dụng và mở xuất bản.',
                          'Tests appear once an administrator imports reviewed content with usage rights and publishes it.'
                        )}
                  </p>
                </Card>
              ) : (
                <div className="grid gap-6">
                  {collections.map(collection => (
                    <section
                      key={collection.id}
                      aria-labelledby={'exam-collection-' + collection.id}
                      className="grid min-w-0 gap-4"
                    >
                      <div className="flex items-center gap-2.5">
                        <h3
                          id={'exam-collection-' + collection.id}
                          className="m-0 text-section font-bold"
                        >
                          {collection.number === null
                            ? t('Các đề khác', 'Other tests')
                            : 'TOEIC LR Collection ' + collection.number}
                        </h3>
                        <span className="inline-flex min-h-6 items-center rounded-full border border-edge/20 bg-surface px-2.5 text-caption font-bold tabular-nums text-ink-muted">
                          {collection.items.length}
                        </span>
                      </div>
                      <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 @min-[31rem]:grid-cols-2 @min-[48rem]:grid-cols-3 @min-[68rem]:grid-cols-4">
                        {collection.items.map((exam, index) => {
                          const catalogState = examCatalogState(exam);
                          const inProgress = exam.latestAttempt
                            ? catalogState === 'in-progress'
                            : inProgressBySlug.has(exam.slug);
                          const locked =
                            exam.locked && !(inProgress && exam.testType === 'FULL_TEST');
                          const status = inProgress
                            ? t('Đang làm', 'In progress')
                            : exam.locked
                              ? t('Gói Premium', 'Premium')
                              : catalogState === 'expired'
                                ? t('Lượt gần nhất đã hết giờ', 'Latest attempt expired')
                                : catalogState === 'not-started'
                                  ? t('Chưa làm', 'Not started')
                                  : catalogState === 'attempted' || exam.bestEstimatedTotal != null
                                    ? t('Đã làm', 'Completed')
                                    : t('Sẵn sàng làm bài', 'Ready to start');
                          return (
                            <li key={exam.id} className="notebook-card-hit min-w-0">
                              <ExamCatalogCard
                                collection={
                                  collection.number === null
                                    ? t('Các đề khác', 'Other tests')
                                    : 'TOEIC LR Collection ' + collection.number
                                }
                                title={exam.title}
                                number={index + 1}
                                minutes={exam.durationMinutes}
                                questions={exam.questionCount}
                                en={en}
                                attempts={
                                  exam.attemptCount != null
                                    ? exam.attemptCount.toLocaleString(en ? 'en-US' : 'vi-VN') +
                                      t(' lượt của bạn', ' of your attempts')
                                    : t(
                                        'Lưu lượt làm trên tài khoản',
                                        'Attempts saved to your account'
                                      )
                                }
                                status={status}
                                active={inProgress}
                                completed={exam.bestEstimatedTotal != null}
                                details={
                                  exam.latestAttempt?.contentChanged && inProgress
                                    ? t('Phiên bản cũ', 'Earlier version')
                                    : exam.bestEstimatedTotal != null
                                      ? t('Cao nhất: ', 'Best: ') +
                                        examEstimatedScore(exam.bestEstimatedTotal) +
                                        '/990'
                                      : undefined
                                }
                                locked={locked}
                                returnId={'exam:' + exam.id}
                                href={
                                  locked
                                    ? '/nang-cap/?from=exam'
                                    : exam.testType === 'FULL_TEST'
                                      ? '/thi-thu/?test=' + encodeURIComponent(exam.slug)
                                      : undefined
                                }
                                onOpen={() => void open(exam)}
                                disabled={Boolean(opening) || loading}
                                action={
                                  inProgress
                                    ? t('Tiếp tục', 'Continue')
                                    : locked
                                      ? t('Mở khóa', 'Unlock')
                                      : opening === exam.slug
                                        ? t('Đang mở…', 'Opening…')
                                        : exam.testType === 'FULL_TEST'
                                          ? t('Chọn chế độ', 'Choose mode')
                                          : t('Bắt đầu', 'Start')
                                }
                              />
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </StableContent>

            <p className="m-0 min-h-6 text-ui text-ink-muted" role="status">
              {startError &&
                t(
                  'Chưa xác nhận mở bài. Bấm lại cùng đề để khôi phục hoặc thử lại lượt vừa tạo.',
                  'The attempt could not be confirmed. Select the same test to resume or retry its creation.'
                )}
            </p>
          </section>
        }
      >
        {historyError ? (
          <li role="alert" className="px-4 py-2 text-caption text-ink-muted">
            {t(
              'Chưa tải được lịch sử. Hãy làm mới để thử lại.',
              'History could not load. Refresh to retry.'
            )}
          </li>
        ) : !history ? (
          <li>
            <ListSkeleton
              kind="rows"
              count={2}
              label={t('Đang tải lịch sử…', 'Loading history…')}
            />
          </li>
        ) : (
          history.map(item => {
            const submitted = item.status === 'SUBMITTED';
            const expired = item.status === 'EXPIRED';
            const estimate =
              submitted && item.estimatedTotal != null
                ? ' · ' + t('Ước lượng ', 'Estimate ') + examEstimatedScore(item.estimatedTotal)
                : '';
            return (
              <HistoryRow
                key={item.id}
                returnId={'attempt:' + item.id}
                title={item.testTitle}
                time={date(item.startedAt)}
                tone={submitted ? 'done' : expired ? 'expired' : 'active'}
                status={
                  submitted
                    ? t('Đã nộp', 'Submitted') + estimate
                    : expired
                      ? t('Hết giờ', 'Expired')
                      : t('Đang làm', 'In progress')
                }
                href={
                  (submitted ? '/thi-thu/xem-lai/' : '/thi-thu/lam-bai/') +
                  '?attempt=' +
                  encodeURIComponent(item.id)
                }
                action={
                  submitted
                    ? t('Xem lại', 'Review')
                    : expired
                      ? t('Mở', 'Open')
                      : t('Tiếp tục', 'Resume')
                }
              />
            );
          })
        )}
      </SampleCatalog>
    </ReturnHighlight>
  );
}
