'use client';

import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Award,
  BookOpen,
  ClipboardList,
  Clock3,
  Headphones,
  Layers,
  ListChecks,
  LockKeyhole,
  RefreshCw,
  Target,
  Trophy,
} from 'lucide-react';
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
import { ButtonLink } from './ui/button-link';
import { ListSkeleton, PanelSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';
import { usePageTitle } from './ui-text';

const examMeta: Record<ExamType, { tone: 'amber' | 'blue' | 'emerald'; Icon: typeof Award }> = {
  FULL_TEST: { tone: 'amber', Icon: Award },
  MINI_TEST: { tone: 'blue', Icon: Layers },
  PART_DRILL: { tone: 'emerald', Icon: Target },
};

function examSkillScope(parts: number[], en: boolean) {
  const hasListening = parts.some(p => p <= 4);
  const hasReading = parts.some(p => p >= 5);
  if (hasListening && hasReading) return { label: 'Listening + Reading · ≤990', Icon: Headphones };
  if (hasListening) return { label: en ? 'Listening · ≤495' : 'Nghe · ≤495', Icon: Headphones };
  return { label: en ? 'Reading · ≤495' : 'Đọc hiểu · ≤495', Icon: BookOpen };
}

export function ExamCatalog() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const login = useAuthModal();
  const en = preferences.language === 'en';
  const requested = useSearchParams().get('test');
  usePageTitle(en ? 'Practice tests' : 'Thi thử');
  return (
    <PageContainer className="grid gap-5 py-4">
      <header>
        <p className="m-0 text-caption font-semibold text-link">{en ? 'Mock Exams' : 'Luyện đề TOEIC'}</p>
        <h1 className="mb-0 mt-1 flex items-center gap-3 text-page font-bold">
          <ClipboardList size={28} aria-hidden="true" />
          {en ? 'Practice tests' : 'Thi thử'}
        </h1>
        <p className="mb-0 mt-2 text-ui text-ink-muted">
          {en
            ? 'Mini tests, Part practice and full practice tests using reviewed content.'
            : 'Bài ngắn, luyện từng Part và đề đầy đủ từ nội dung đã được duyệt.'}
        </p>
      </header>
      {!ready ? (
        <PanelSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} />
      ) : !user ? (
        <Card>
          <h2 className="m-0 text-section font-bold">{en ? 'Keep your test history' : 'Lưu lại các lượt làm bài'}</h2>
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
        if (!controller.signal.aborted) setItems(value.items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    loadExamHistory(controller.signal)
      .then(value => {
        if (!controller.signal.aborted) setHistory(value.items);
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
      if (!job.current || job.current.slug !== exam.slug) job.current = { slug: exam.slug, requestId: crypto.randomUUID() };
      const attempt = current.attempt ?? (await startExam(exam.slug, job.current.requestId, controller.signal));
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

  return (
    <ReturnHighlight scope="exams" className="contents">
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
            <h2 className="m-0 text-section font-bold">{t('Đề đang mở', 'Available tests')}</h2>
            {shown && shown.length > 0 && (
              <span className="inline-flex min-h-6 items-center rounded-full border border-edge/20 bg-surface px-2.5 text-caption font-bold tabular-nums text-ink-muted">
                {shown.length}
              </span>
            )}
          </div>
          <Button size="sm" disabled={loading || Boolean(opening)} onClick={() => setRevision(value => value + 1)}>
            <RefreshCw size={15} aria-hidden="true" />
            {t('Làm mới', 'Refresh')}
          </Button>
        </div>

        {!requested && availableTypes.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('Lọc theo loại đề', 'Filter by test type')}>
            <button
              type="button"
              aria-pressed={filterType === ''}
              onClick={() => setFilterType('')}
              className={cx(
                'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:cursor-default disabled:opacity-50',
                filterType === ''
                  ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                  : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink',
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
                    : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink',
                )}
              >
                <span>{type === 'FULL_TEST' ? 'Full Test · 200' : examTypeLabel(type, en)}</span>
                <span className="opacity-75 tabular-nums">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="m-0 text-ui text-ink-muted">
          {t('Chưa tải được danh sách mới nhất. Hãy thử làm mới.', 'The latest catalog could not load. Please refresh.')}
        </p>
      )}

      <StableContent pending={loading && !error}>
        {!items ? (
          loading ? (
            <ListSkeleton kind="cards" count={2} label={t('Đang tải danh sách…', 'Loading catalog…')} />
          ) : (
            <Card className="min-h-64">
              <p role="status">{loading ? t('Đang tải đề…', 'Loading tests…') : t('Danh sách đề chưa khả dụng.', 'Test catalog is unavailable.')}</p>
            </Card>
          )
        ) : shown?.length === 0 ? (
          <Card className="grid min-h-64 content-center gap-3">
            <h3 className="m-0 text-section font-bold">
              {requested ? t('Đề được chọn chưa khả dụng', 'The selected test is unavailable') : t('Đề thi đang được chuẩn bị', 'Test content is being prepared')}
            </h3>
            <p className="m-0 text-ui text-ink-muted">
              {requested
                ? t('Hãy chọn đề khác hoặc làm mới lộ trình. Không có bài được tự mở.', 'Choose another test or refresh your plan. No attempt has been started.')
                : t('Đề sẽ xuất hiện khi quản trị viên nhập nội dung có quyền sử dụng và mở xuất bản.', 'Tests appear once an administrator imports reviewed content with usage rights and publishes it.')}
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {shown?.map(exam => {
              const { tone, Icon } = examMeta[exam.testType];
              const scope = examSkillScope(exam.parts, en);
              const ScopeIcon = scope.Icon;
              const catalogState = examCatalogState(exam);
              const inProgress = exam.latestAttempt ? catalogState === 'in-progress' : inProgressBySlug.has(exam.slug);
              return (
                <article key={exam.id} className="notebook-card-hit">
                  <Card
                    padding="none"
                    data-return-card={'exam:' + exam.id}
                    data-tone={tone}
                    className="practice-catalog-card return-highlight-card notebook-card flex h-full flex-col overflow-hidden"
                  >
                    <div className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="practice-catalog-icon inline-grid h-9 w-9 shrink-0 place-items-center rounded-lg border">
                            <Icon size={18} aria-hidden="true" />
                          </span>
                          <span className="practice-catalog-badge inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold">
                            {examTypeLabel(exam.testType, en)}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-edge/16 bg-surface-muted/75 px-2.5 py-0.5 text-[11.5px] font-semibold text-ink-muted">
                          <ScopeIcon size={12} aria-hidden="true" />
                          {scope.label}
                        </span>
                      </div>

                      <h3 className="m-0 text-[1.0625rem] font-bold leading-snug text-ink">
                        <span className="notebook-card-mark">{exam.title}</span>
                      </h3>

                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-edge/15 bg-surface-muted/65 px-2.5 py-1 text-caption font-semibold tabular-nums text-ink">
                          <ListChecks size={13} aria-hidden="true" className="text-ink-muted" />
                          {exam.questionCount} {t('câu', 'questions')}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-edge/15 bg-surface-muted/65 px-2.5 py-1 text-caption font-semibold tabular-nums text-ink">
                          <Clock3 size={13} aria-hidden="true" className="text-ink-muted" />
                          {exam.durationMinutes} {t('phút', 'min')}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-edge/15 bg-surface px-2.5 py-1 text-caption font-medium text-ink-muted">
                          Part {exam.parts.join(', ')}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-edge/12 bg-surface-muted/40 px-4 py-3 sm:px-5">
                      <div className="min-w-0 text-caption">
                        {inProgress ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-link">
                            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-action" />
                            {t('Đang làm dở', 'In progress')}{exam.latestAttempt?.contentChanged && t(' · Phiên bản cũ', ' · Earlier version')}
                          </span>
                        ) : exam.bestEstimatedTotal != null ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-ink">
                            <Trophy size={13} aria-hidden="true" className="text-[hsl(var(--warning-text))]" />
                            {t('Cao nhất', 'Best')}: {examEstimatedScore(exam.bestEstimatedTotal)}/990
                          </span>
                        ) : exam.locked ? (
                          <span className="font-medium text-ink-muted">{t('Gói Pro / Intensive', 'Pro / Intensive')}</span>
                        ) : (
                          <span className="font-medium text-ink-muted">{catalogState === 'expired' ? t('Lượt gần nhất đã hết giờ', 'Latest attempt expired') : catalogState === 'not-started' ? t('Chưa làm', 'Not started') : catalogState === 'attempted' ? t('Đã luyện tập', 'Previously attempted') : t('Sẵn sàng làm bài', 'Ready to start')}</span>
                        )}
                      </div>

                      {exam.locked ? (
                        <ButtonLink href="/nang-cap/" variant="secondary" size="sm">
                          <LockKeyhole size={14} aria-hidden="true" />
                          {t('Mở khóa', 'Unlock')}
                        </ButtonLink>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={Boolean(opening) || loading}
                          onClick={() => void open(exam)}
                          className="practice-catalog-cta"
                        >
                          {opening === exam.slug
                            ? t('Đang mở…', 'Opening…')
                            : inProgress
                              ? t('Tiếp tục', 'Continue')
                              : t('Bắt đầu', 'Start')}
                          <ArrowRight size={15} aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </Card>
                </article>
              );
            })}
          </div>
        )}
      </StableContent>

      <p className="m-0 min-h-6 text-ui text-ink-muted" role="status">
        {startError &&
          t(
            'Chưa xác nhận mở bài. Bấm lại cùng đề để khôi phục hoặc thử lại lượt vừa tạo.',
            'The attempt could not be confirmed. Select the same test to resume or retry its creation.',
          )}
      </p>

      <section className="grid gap-3.5">
        <h2 className="m-0 text-section font-bold">{t('Lịch sử của bạn', 'Your test history')}</h2>
        {historyError ? (
          <p role="alert" className="m-0 text-ui text-ink-muted">
            {t('Chưa tải được lịch sử. Hãy làm mới để thử lại.', 'History could not load. Refresh to retry.')}
          </p>
        ) : !history ? (
          <ListSkeleton kind="rows" count={3} label={t('Đang tải lịch sử…', 'Loading history…')} />
        ) : !history.length ? (
          <p className="m-0 text-ui text-ink-muted">{t('Chưa có lượt làm bài được ghi nhận.', 'No test attempts have been recorded.')}</p>
        ) : (
          <ol className="m-0 grid list-none divide-y divide-line overflow-hidden rounded-card border-[1.5px] border-edge/35 bg-surface p-0 shadow-[2px_2px_0_color-mix(in_srgb,var(--nh-shadow-color)_14%,transparent)]">
            {history.map(item => (
              <li
                key={item.id}
                data-return-card={'attempt:' + item.id}
                className="return-highlight-card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-accent/20 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="m-0 text-ui font-bold text-ink">{item.testTitle}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-ink-muted">
                    <span className="tabular-nums">{date(item.startedAt)}</span>
                    <span
                      className={cx(
                        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-none',
                        item.status === 'SUBMITTED'
                          ? 'border-[var(--app-answer-correct-edge)]/45 bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]'
                          : item.status === 'EXPIRED'
                            ? 'border-edge/20 bg-surface-muted text-ink-muted'
                            : 'border-link/40 bg-accent/55 text-link',
                      )}
                    >
                      {item.status === 'SUBMITTED'
                        ? t('Đã nộp', 'Submitted')
                        : item.status === 'EXPIRED'
                          ? t('Hết giờ', 'Expired')
                          : t('Đang làm', 'In progress')}
                    </span>
                    {item.status === 'SUBMITTED' && item.estimatedTotal != null && (
                      <span className="font-semibold tabular-nums text-ink">
                        {t('Ước lượng', 'Estimate')}: {examEstimatedScore(item.estimatedTotal)}
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={(item.status === 'SUBMITTED' ? '/thi-thu/xem-lai/' : '/thi-thu/lam-bai/') + '?attempt=' + encodeURIComponent(item.id)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-control border border-edge/22 bg-surface px-3 text-caption font-semibold text-link no-underline transition-colors hover:border-link hover:bg-accent/35"
                >
                  {item.status === 'SUBMITTED' ? t('Xem lại', 'Review') : t('Mở lượt làm bài', 'Open attempt')}
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="m-0 border-t border-line pt-4 text-caption text-ink-muted">
        {t(
          'Điểm hiển thị là ước lượng tham khảo từ bài luyện, không phải quy đổi ETS hoặc dự đoán điểm thi đã hiệu chỉnh. Đề chỉ có một kỹ năng không có điểm tổng.',
          'Scores are reference estimates for practice, not ETS conversions or calibrated score predictions. Single-section tests have no total score.',
        )}
      </p>
    </ReturnHighlight>
  );
}
