'use client';
import { usePremiumPrompt } from './premium-prompt';
import { PremiumMark } from './premium-mark';

import { useContentAccess } from './use-content-access';
import { WritingIcon } from './ui/page-icons';
import topics from '../lib/writing-topics.json';
import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Clock3, FileText, Sparkles, Trophy } from 'lucide-react';
import {
  loadCurrentWriting,
  loadWritingCatalog,
  loadWritingHistory,
  startWriting,
  writingTypeLabel,
  type WritingAttempt,
  type WritingPromptSummary,
  type WritingTaskType,
} from '../lib/writing-api';
import { buttonBaseClass, buttonSizes, buttonVariants, cx } from '../lib/ui-variants';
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

const taskMeta: Record<WritingTaskType, { tone: 'violet' | 'blue' | 'amber'; partCode: string }> = {
  OPINION: { tone: 'violet', partCode: 'TOEIC Q8' },
  EMAIL_REPLY: { tone: 'blue', partCode: 'TOEIC Q6–7' },
  PHOTO_SENTENCE: { tone: 'amber', partCode: 'TOEIC Q1–5' },
};

const TASK_ORDER: WritingTaskType[] = ['OPINION', 'EMAIL_REPLY', 'PHOTO_SENTENCE'];

const originalTopics: Record<string, string> = {
  'photo-office-team-discussion': 'office',
  'photo-cafe-customer-service': 'food',
  'email-reschedule-client-meeting': 'events',
  'email-respond-supplier-delay': 'logistics',
  'opinion-remote-vs-office-work': 'office',
  'opinion-company-training-investment': 'training',
};

function topicFor(slug: string) {
  return topics.find(
    topic => topic.key === originalTopics[slug] || slug.startsWith('workshop-' + topic.key + '-')
  );
}

export function WritingCatalog() {
  const { user, ready } = useProgress();
  const access = useContentAccess(user?.id);
  const { preferences } = usePreferences();
  const login = useAuthModal();
  const en = preferences.language === 'en';
  usePageTitle(en ? 'Writing practice' : 'Luyện viết');
  return (
    <PageContainer variant="compact" className="grid gap-5 py-4">
      <header>
        <p className="m-0 text-caption font-semibold text-link">Writing</p>
        <h1 className="mb-0 mt-1 flex items-center gap-3 text-page font-bold">
          <WritingIcon />
          {en ? 'Writing practice' : 'Luyện viết'}
        </h1>
        <p className="mb-0 mt-2 text-ui text-ink-muted">
          {en
            ? 'Practise a sentence, an email or an opinion essay with TOEIC Writing (0–200) scoring and Vietnamese feedback.'
            : 'Luyện viết câu, trả lời email và trình bày quan điểm kèm chấm điểm TOEIC Writing (0–200) và nhận xét tiếng Việt.'}
        </p>
      </header>
      {!ready ? (
        <PanelSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} />
      ) : !user ? (
        <Card>
          <h2 className="m-0 text-section font-bold">
            {en ? 'A notebook for your writing' : 'Lưu lại hành trình luyện viết'}
          </h2>
          <p className="text-ui text-ink-muted">
            {en
              ? 'Sign in to save drafts, receive TOEIC Writing feedback, and keep your history.'
              : 'Đăng nhập để lưu bản nháp, nhận chấm điểm TOEIC Writing và giữ lại lịch sử luyện viết.'}
          </p>
          <Button variant="primary" onClick={login}>
            {en ? 'Sign in' : 'Đăng nhập'}
          </Button>
        </Card>
      ) : (
        <PrivateWriting key={user.id} en={en} access={access} />
      )}
    </PageContainer>
  );
}

function PrivateWriting({
  en,
  access,
}: {
  en: boolean;
  access: ReturnType<typeof useContentAccess>;
}) {
  const promptPremium = usePremiumPrompt();
  const t = (vi: string, english: string) => (en ? english : vi);
  const router = useRouter();
  const [items, setItems] = useState<WritingPromptSummary[] | null>(null);
  const [history, setHistory] = useState<WritingAttempt[] | null>(null);
  const [filterType, setFilterType] = useState<'' | WritingTaskType>('');
  const [error, setError] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState(false);
  const lock = useRef(false);
  const job = useRef<{ slug: string; requestId: string } | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    setHistoryError(false);
    loadWritingCatalog(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setItems(data.items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    loadWritingHistory(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setHistory(data.items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setHistoryError(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => () => request.current?.abort(), []);

  async function open(item: WritingPromptSummary) {
    if (lock.current) return;
    lock.current = true;
    setOpening(item.slug);
    setOpenError(false);
    const controller = new AbortController();
    request.current = controller;
    try {
      const current = await loadCurrentWriting(item.slug, controller.signal);
      if (controller.signal.aborted) return;
      if (!job.current || job.current.slug !== item.slug)
        job.current = { slug: item.slug, requestId: crypto.randomUUID() };
      const attempt =
        current.attempt ??
        (await startWriting(item.slug, job.current.requestId, controller.signal));
      if (!controller.signal.aborted) {
        rememberReturnedCard('writing', 'prompt:' + item.id);
        router.push('/luyen-viet/lam-bai/?attempt=' + encodeURIComponent(attempt.id));
      }
    } catch {
      if (!controller.signal.aborted) setOpenError(true);
    } finally {
      if (!controller.signal.aborted) {
        lock.current = false;
        setOpening(null);
      }
    }
  }

  const promptStatus = useMemo(() => {
    const map = new Map<
      string,
      { hasDraft: boolean; bestScore: number | null; cefr: string | null }
    >();
    for (const attempt of history ?? []) {
      const slug = attempt.prompt?.slug;
      if (!slug) continue;
      const prev = map.get(slug) ?? { hasDraft: false, bestScore: null, cefr: null };
      if (attempt.status === 'DRAFT') prev.hasDraft = true;
      const score =
        attempt.job?.status === 'COMPLETED'
          ? (attempt.job.result?.overallScore ?? attempt.job.overallScore ?? null)
          : null;
      const cefr =
        attempt.job?.status === 'COMPLETED'
          ? (attempt.job.result?.cefrLevel ?? attempt.job.cefrLevel ?? null)
          : null;
      if (score != null && (prev.bestScore == null || score > prev.bestScore)) {
        prev.bestScore = score;
        prev.cefr = cefr;
      }
      map.set(slug, prev);
    }
    return map;
  }, [history]);

  const taskTabs = useMemo(() => {
    const counts = new Map<WritingTaskType, number>();
    for (const item of items ?? []) counts.set(item.taskType, (counts.get(item.taskType) ?? 0) + 1);
    return TASK_ORDER.filter(type => counts.has(type)).map(type => ({
      type,
      count: counts.get(type)!,
    }));
  }, [items]);

  const shown = useMemo(() => {
    if (!items) return null;
    return filterType ? items.filter(item => item.taskType === filterType) : items;
  }, [items, filterType]);

  return (
    <ReturnHighlight scope="writing" className="contents">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="m-0 text-section font-bold">{t('Chọn bài viết', 'Choose a task')}</h2>
            {shown && shown.length > 0 && (
              <span className="inline-flex min-h-6 items-center rounded-full border border-edge/20 bg-surface px-2.5 text-caption font-bold tabular-nums text-ink-muted">
                {shown.length}
              </span>
            )}
          </div>
        </div>

        {taskTabs.length > 1 && (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label={t('Lọc theo dạng bài viết', 'Filter by writing task')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterType === ''}
              onClick={() => setFilterType('')}
              className={cx(
                'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                filterType === ''
                  ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                  : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
              )}
            >
              <span>{t('Tất cả dạng bài', 'All tasks')}</span>
              <span className="opacity-75 tabular-nums">{items?.length ?? 0}</span>
            </button>
            {taskTabs.map(({ type, count }) => (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={filterType === type}
                onClick={() => setFilterType(type)}
                className={cx(
                  'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                  filterType === type
                    ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                    : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
                )}
              >
                <span>{writingTypeLabel(type, en)}</span>
                <span className="opacity-75 tabular-nums">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="m-0 text-ui text-ink-muted">
          {t(
            'Chưa tải được danh sách mới nhất. Hãy tải lại trang.',
            'The latest list could not load. Please reload the page.'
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
            <Card className="min-h-56">
              <p role="status">
                {loading
                  ? t('Đang tải bài viết…', 'Loading tasks…')
                  : t('Danh sách chưa khả dụng.', 'The list is unavailable.')}
              </p>
            </Card>
          )
        ) : !shown?.length ? (
          <Card className="grid min-h-56 content-center gap-3">
            <h3 className="m-0 text-learning font-bold">
              {t('Bài luyện viết đang được chuẩn bị', 'Writing tasks are being prepared')}
            </h3>
            <p className="m-0 text-ui text-ink-muted">
              {t(
                'Bài sẽ xuất hiện khi nội dung được duyệt và xuất bản.',
                'Tasks appear once reviewed content is published.'
              )}
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {shown.map(item => {
              const { tone, partCode } = taskMeta[item.taskType];
              const topic = topicFor(item.slug);
              const status = promptStatus.get(item.slug);
              const locked = access.locked(item.id) && !status?.hasDraft;
              return (
                <article key={item.id} className="notebook-card-hit">
                  <Card
                    padding="none"
                    data-return-card={'prompt:' + item.id}
                    data-tone={tone}
                    className="practice-catalog-card return-highlight-card notebook-card flex h-full flex-col overflow-hidden"
                  >
                    <button
                      type="button"
                      disabled={loading || Boolean(opening)}
                      aria-busy={opening === item.slug}
                      aria-label={
                        locked
                          ? 'Premium · ' + item.title
                          : (status?.hasDraft
                              ? t('Tiếp tục viết', 'Continue writing')
                              : t('Bắt đầu', 'Start')) +
                            ' ' +
                            item.title
                      }
                      onClick={() =>
                        locked
                          ? promptPremium('writing', item.title, undefined, {
                              contentId: item.id,
                              onUnlocked: () => void open(item),
                            })
                          : void open(item)
                      }
                      className="absolute inset-0 z-10 cursor-pointer rounded-card border-0 bg-transparent p-0 focus-visible:outline-none disabled:cursor-wait"
                    />
                    <div className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="practice-catalog-badge inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold">
                          {writingTypeLabel(item.taskType, en)}
                        </span>
                        <div className="ms-auto flex items-center gap-2">
                          {locked && <PremiumMark />}
                          <span className="rounded-md border border-edge/16 bg-surface-muted/75 px-2 py-0.5 font-mono text-[11px] font-bold text-ink-muted">
                            {partCode}
                          </span>
                        </div>
                      </div>

                      <h3 className="m-0 text-[1.0625rem] font-bold leading-snug text-ink">
                        {topic && (
                          <span className="mb-1 block text-caption font-semibold text-ink-muted">
                            {en ? topic.en : topic.vi}
                          </span>
                        )}
                        <span className="notebook-card-mark">{item.title}</span>
                      </h3>

                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-edge/15 bg-surface-muted/65 px-2.5 py-1 text-caption font-semibold tabular-nums text-ink">
                          <Clock3 size={13} aria-hidden="true" className="text-ink-muted" />
                          {Math.ceil(item.timeLimitSeconds / 60)} {t('phút', 'min')}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-edge/15 bg-surface-muted/65 px-2.5 py-1 text-caption font-semibold tabular-nums text-ink">
                          <FileText size={13} aria-hidden="true" className="text-ink-muted" />
                          {item.minWords}–{item.maxWords} {t('từ', 'words')}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-edge/12 bg-surface-muted/40 px-4 py-3 sm:px-5">
                      <div className="min-w-0 text-caption">
                        {status?.hasDraft ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-link">
                            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-action" />
                            {t('Có bản nháp', 'Draft saved')}
                          </span>
                        ) : status?.bestScore != null ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-ink">
                            <Trophy
                              size={13}
                              aria-hidden="true"
                              className="text-[hsl(var(--warning-text))]"
                            />
                            {status.bestScore}/200{status.cefr ? ` · ${status.cefr}` : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-ink-muted">
                            <Sparkles size={13} aria-hidden="true" className="text-link/75" />
                            {t('Chấm AI 0–200', 'AI score 0–200')}
                          </span>
                        )}
                      </div>

                      <span
                        aria-hidden="true"
                        className={cx(
                          buttonBaseClass,
                          buttonVariants.primary,
                          buttonSizes.sm,
                          'practice-catalog-cta pointer-events-none',
                          (loading || Boolean(opening)) && 'opacity-75'
                        )}
                      >
                        {opening === item.slug
                          ? t('Đang mở…', 'Opening…')
                          : status?.hasDraft
                            ? t('Tiếp tục viết', 'Continue')
                            : t('Bắt đầu', 'Start')}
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

      <p role="status" className="m-0 min-h-6 text-ui text-ink-muted">
        {openError &&
          t(
            'Chưa xác nhận mở bài. Bấm lại cùng bài để tiếp tục hoặc khôi phục lượt vừa tạo.',
            'The attempt could not be confirmed. Select the same task to resume or recover its creation.'
          )}
      </p>

      <section className="grid gap-3.5">
        <h2 className="m-0 text-section font-bold">{t('Bài viết của bạn', 'Your writing')}</h2>
        {historyError ? (
          <p role="alert">
            {t(
              'Chưa tải được lịch sử. Hãy tải lại trang.',
              'History could not load. Please reload the page.'
            )}
          </p>
        ) : !history ? (
          <ListSkeleton kind="rows" count={3} label={t('Đang tải lịch sử…', 'Loading history…')} />
        ) : !history.length ? (
          <p className="m-0 text-ui text-ink-muted">
            {t('Chưa có bài viết đã lưu.', 'No saved writing yet.')}
          </p>
        ) : (
          <div className="overflow-hidden rounded-card border-2 border-edge/35 bg-surface shadow-[2px_2px_0_color-mix(in_srgb,var(--nh-shadow-color)_14%,transparent)]">
            {history.map(attempt => {
              const score =
                attempt.job?.status === 'COMPLETED'
                  ? (attempt.job.result?.overallScore ?? attempt.job.overallScore)
                  : null;
              const cefr =
                attempt.job?.status === 'COMPLETED'
                  ? (attempt.job.result?.cefrLevel ?? attempt.job.cefrLevel)
                  : null;
              return (
                <Link
                  key={attempt.id}
                  data-return-card={'attempt:' + attempt.id}
                  href={'/luyen-viet/lam-bai/?attempt=' + encodeURIComponent(attempt.id)}
                  className="return-highlight-card flex min-h-18 flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 text-ink no-underline transition-colors last:border-0 hover:bg-accent/20 sm:px-5"
                >
                  <span className="min-w-0">
                    <strong className="block text-ui font-bold">{attempt.prompt.title}</strong>
                    <time
                      dateTime={attempt.startedAt}
                      className="mt-0.5 block text-caption tabular-nums text-ink-muted"
                    >
                      {new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                        timeZone: 'Asia/Ho_Chi_Minh',
                      }).format(new Date(attempt.startedAt))}
                    </time>
                  </span>
                  <span
                    className={cx(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-caption font-semibold tabular-nums',
                      attempt.status === 'SUBMITTED'
                        ? 'border-[var(--app-answer-correct-edge)]/45 bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]'
                        : attempt.status === 'EXPIRED'
                          ? 'border-edge/20 bg-surface-muted text-ink-muted'
                          : 'border-link/40 bg-accent/55 text-link'
                    )}
                  >
                    {attempt.status === 'SUBMITTED'
                      ? score != null
                        ? `${score}/200${cefr ? ` · ${cefr}` : ''}`
                        : t('Đã nộp', 'Submitted')
                      : attempt.status === 'EXPIRED'
                        ? t('Đã hết giờ', 'Time ended')
                        : t('Tiếp tục viết', 'Continue writing')}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </ReturnHighlight>
  );
}
