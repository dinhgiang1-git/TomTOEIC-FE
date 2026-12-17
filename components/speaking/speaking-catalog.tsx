'use client';

import { ArrowRight, Clock3, Sparkles, Trophy } from 'lucide-react';
import {
  speakingDifficultyLabel,
  speakingTaskLabel,
  type SpeakingAttempt,
  type SpeakingHistoryResponse,
  type SpeakingPromptSummary,
  type SpeakingTaskType,
} from '../../lib/speaking-api';
import { buttonBaseClass, buttonSizes, buttonVariants, cx } from '../../lib/ui-variants';
import { PremiumMark } from '../premium-mark';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { ListSkeleton } from '../ui/loading-skeleton';
import { PageContainer } from '../ui/page-container';
import { SpeakingIcon } from '../ui/page-icons';
import { StableContent } from '../ui/stable-content';
import { formatSpeakingDate, TASK_META } from './speaking-shared';

type Props = {
  en: boolean;
  aiAvailable: boolean;
  signedIn: boolean;
  prompts: SpeakingPromptSummary[];
  filteredPrompts: SpeakingPromptSummary[];
  promptsLoading: boolean;
  promptsError: string;
  filter: SpeakingTaskType | 'ALL';
  taskTabs: { type: SpeakingTaskType; count: number }[];
  bestBySlug: Map<string, { bestScore: number; cefr: string }>;
  history: SpeakingHistoryResponse | null;
  historyLoading: boolean;
  isLocked: (id: string) => boolean;
  onFilterChange: (value: SpeakingTaskType | 'ALL') => void;
  onRetryCatalog: () => void;
  onSelectPrompt: (item: SpeakingPromptSummary) => void;
  onOpenAttempt: (attempt: SpeakingAttempt) => void;
};

export function SpeakingCatalog({
  en,
  aiAvailable,
  signedIn,
  prompts,
  filteredPrompts,
  promptsLoading,
  promptsError,
  filter,
  taskTabs,
  bestBySlug,
  history,
  historyLoading,
  isLocked,
  onFilterChange,
  onRetryCatalog,
  onSelectPrompt,
  onOpenAttempt,
}: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);

  return (
    <PageContainer variant="compact" className="grid gap-5 py-4">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 text-caption font-semibold text-link">Speaking · 0–200</p>
          {aiAvailable && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--app-answer-correct-edge)]/35 bg-[var(--app-answer-correct-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--app-answer-correct-ink)]">
              <Sparkles size={11} aria-hidden="true" />
              {t('AI Coach sẵn sàng', 'AI Coach live')}
            </span>
          )}
        </div>
        <h1 className="mb-0 mt-1 flex items-center gap-3 text-page font-bold">
          <SpeakingIcon />
          {t('Luyện nói TOEIC', 'TOEIC Speaking')}
        </h1>
        <p className="mb-0 mt-2 text-ui text-ink-muted">
          {t(
            'Chọn một bài nói bên dưới để vào phòng thu tập trung với đồng hồ chuẩn bị, thu âm giọng nói và chấm điểm thang 0–200.',
            'Choose a speaking task below to open the focused recording studio with prep timers, voice capture, and 0–200 scoring.'
          )}
        </p>
      </header>

      {signedIn && history && history.summary.totalAttempts > 0 && (
        <section
          aria-label={t('Thống kê luyện nói của bạn', 'Your speaking stats')}
          className="grid gap-3 sm:grid-cols-3"
        >
          <Card padding="sm" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">
              {t('Số lượt đã luyện', 'Completed')}
            </span>
            <strong className="text-section font-bold tabular-nums">
              {history.summary.totalAttempts}
            </strong>
          </Card>
          <Card padding="sm" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">{t('Điểm trung bình', 'Average')}</span>
            <strong className="text-section font-bold tabular-nums">
              {history.summary.averageOverallScore}
              <span className="text-caption font-normal text-ink-muted">/200</span>
            </strong>
          </Card>
          <Card padding="sm" tone="tint" className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-muted">{t('Điểm cao nhất', 'Best score')}</span>
            <strong className="text-section font-bold tabular-nums text-link">
              {history.summary.bestOverallScore}
              <span className="text-caption font-normal text-ink-muted">/200</span>
            </strong>
          </Card>
        </section>
      )}

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="m-0 text-section font-bold">{t('Chọn bài nói', 'Choose a task')}</h2>
            {filteredPrompts.length > 0 && (
              <span className="inline-flex min-h-6 items-center rounded-full border border-edge/20 bg-surface px-2.5 text-caption font-bold tabular-nums text-ink-muted">
                {filteredPrompts.length}
              </span>
            )}
          </div>
        </div>

        {taskTabs.length > 1 && (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label={t('Lọc theo dạng bài nói', 'Filter by speaking task')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'ALL'}
              onClick={() => onFilterChange('ALL')}
              className={cx(
                'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                filter === 'ALL'
                  ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                  : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
              )}
            >
              <span>{t('Tất cả dạng bài', 'All tasks')}</span>
              <span className="tabular-nums opacity-75">{prompts.length}</span>
            </button>
            {taskTabs.map(({ type, count }) => (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={filter === type}
                onClick={() => onFilterChange(type)}
                className={cx(
                  'inline-flex min-h-[var(--ctrl-h-xs)] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                  filter === type
                    ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)]'
                    : 'border-edge/20 bg-surface text-ink-muted hover:border-edge/45 hover:text-ink'
                )}
              >
                <span>{speakingTaskLabel(type, en)}</span>
                <span className="tabular-nums opacity-75">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <StableContent pending={promptsLoading && !promptsError}>
        {promptsLoading && prompts.length === 0 ? (
          <ListSkeleton
            kind="cards"
            count={4}
            label={t('Đang tải danh sách bài nói…', 'Loading speaking tasks…')}
          />
        ) : promptsError ? (
          <Card
            padding="lg"
            className="grid min-h-48 content-center justify-items-center gap-3 text-center"
          >
            <p role="alert" className="m-0 text-danger">
              {promptsError}
            </p>
            <Button onClick={onRetryCatalog}>{t('Thử lại', 'Try again')}</Button>
          </Card>
        ) : filteredPrompts.length === 0 ? (
          <Card className="grid min-h-48 content-center gap-2">
            <h3 className="m-0 text-learning font-bold">
              {t('Chưa có bài nói nào trong nhóm này', 'No tasks in this category yet')}
            </h3>
            <p className="m-0 text-ui text-ink-muted">
              {t(
                'Hãy thử chọn dạng bài khác ở thanh lọc phía trên.',
                'Try choosing another task type above.'
              )}
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filteredPrompts.map(item => {
              const { tone, partCode } = TASK_META[item.taskType];
              const best = bestBySlug.get(item.slug);
              const locked = isLocked(item.id);
              return (
                <article key={item.id} className="notebook-card-hit">
                  <Card
                    padding="none"
                    data-tone={tone}
                    className="practice-catalog-card notebook-card flex h-full flex-col overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-label={
                        (locked ? 'Premium' : t('Luyện nói', 'Practice')) + ' ' + item.title
                      }
                      onClick={() => onSelectPrompt(item)}
                      className="absolute inset-0 z-10 cursor-pointer rounded-card border-0 bg-transparent p-0 focus-visible:outline-none"
                    />
                    <div className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="practice-catalog-badge inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold">
                          {speakingTaskLabel(item.taskType, en)}
                        </span>
                        <div className="ms-auto flex items-center gap-2">
                          {locked && <PremiumMark />}
                          <span className="rounded-md border border-edge/16 bg-surface-muted/75 px-2 py-0.5 font-mono text-[11px] font-bold text-ink-muted">
                            {partCode}
                          </span>
                        </div>
                      </div>

                      <div className="grid gap-1">
                        <h3 className="m-0 text-[1.05rem] font-bold leading-snug text-ink">
                          <span className="notebook-card-mark">{item.title}</span>
                        </h3>
                        <p className="m-0 text-caption text-ink-muted">{item.titleVi}</p>
                      </div>

                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-0.5">
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-edge/15 bg-surface-muted/65 px-2.5 py-1 text-caption font-semibold tabular-nums text-ink">
                          <Clock3 size={13} aria-hidden="true" className="text-ink-muted" />
                          {t(
                            `Chuẩn bị ${item.prepSeconds}s · Nói ${item.speakSeconds}s`,
                            `Prep ${item.prepSeconds}s · Speak ${item.speakSeconds}s`
                          )}
                        </span>
                        <span className="inline-flex items-center rounded-md border border-edge/15 bg-surface-muted/65 px-2.5 py-1 text-caption font-semibold text-ink-muted">
                          {speakingDifficultyLabel(item.difficulty, en)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-line/80 bg-surface-muted/35 px-4 py-3 sm:px-5">
                      {best ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold tabular-nums text-[var(--app-answer-correct-ink)]">
                          <Trophy size={14} aria-hidden="true" />
                          {t('Cao nhất:', 'Best:')} {best.bestScore}/200 · {best.cefr}
                        </span>
                      ) : (
                        <span className="text-xs text-ink-muted">
                          {t('Chưa luyện', 'Not tried yet')}
                        </span>
                      )}
                      <span
                        aria-hidden="true"
                        className={cx(
                          buttonBaseClass,
                          buttonVariants.primary,
                          buttonSizes.sm,
                          'practice-catalog-cta pointer-events-none'
                        )}
                      >
                        <span>{t('Luyện nói', 'Practice')}</span>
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

      {signedIn && (historyLoading || (history && history.items.length > 0)) && (
        <section aria-labelledby="speaking-history-heading" className="grid gap-3 pt-2">
          <h2 id="speaking-history-heading" className="m-0 text-section font-bold">
            {t('Lịch sử luyện nói gần đây', 'Recent speaking history')}
          </h2>
          {historyLoading && !history ? (
            <p role="status" className="m-0 text-ui text-ink-muted">
              {t('Đang tải lịch sử…', 'Loading history…')}
            </p>
          ) : history && history.items.length > 0 ? (
            <div className="overflow-hidden rounded-[16px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)]">
              {history.items.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenAttempt(item)}
                  className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 border-0 border-b border-line bg-transparent px-4 py-3.5 text-left font-inherit text-ink transition-colors last:border-0 hover:bg-accent/25"
                >
                  <div className="min-w-0">
                    <p className="m-0 font-bold">{item.promptTitle}</p>
                    <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                      {speakingTaskLabel(item.taskType, en)} · {item.wordsPerMinute} WPM ·{' '}
                      {formatSpeakingDate(item.createdAt, en)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="accent" size="sm">
                      {item.cefrLevel}
                    </Badge>
                    <strong className="text-learning font-bold tabular-nums text-link">
                      {item.overallScore}/200
                    </strong>
                  </div>
                </button>
              ))}
            </div>
          ) : null}
        </section>
      )}
    </PageContainer>
  );
}
