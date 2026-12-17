import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../lib/ui-variants';
import { PageContainer } from './page-container';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      {...props}
      aria-hidden="true"
      className={cx('skeleton-block block h-4 rounded-control', className)}
    />
  );
}
export function LoadingRegion({
  children,
  label = 'Đang tải nội dung…',
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode; label?: string }) {
  return (
    <div
      {...props}
      role="status"
      aria-busy="true"
      className={cx('skeleton-region min-w-0', className)}
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}
function Lines() {
  return (
    <div className="grid gap-3">
      <Skeleton className="w-3/4" />
      <Skeleton className="w-full" />
      <Skeleton className="w-1/2" />
    </div>
  );
}
export function PanelSkeleton({ label, className }: { label?: string; className?: string }) {
  return (
    <LoadingRegion label={label} className={className}>
      <div className="grid min-h-56 content-start gap-6 rounded-card border border-edge bg-surface p-5 sm:p-5">
        <Skeleton className="h-6 w-2/5" />
        <Lines />
        <Skeleton className="mt-3 h-[var(--ctrl-h-md)] w-28" />
      </div>
    </LoadingRegion>
  );
}
export type SkeletonListKind =
  'books' | 'topics' | 'lessons' | 'media' | 'audio' | 'plans' | 'cards' | 'rows';
export function ListSkeleton({
  kind = 'cards',
  count,
  label,
  heading = false,
}: {
  kind?: SkeletonListKind;
  count?: number;
  label?: string;
  heading?: boolean;
}) {
  const amount = Math.max(
    1,
    Math.min(48, count ?? (kind === 'books' ? 5 : kind === 'plans' ? 3 : kind === 'rows' ? 4 : 6))
  );
  const columns =
    kind === 'books'
      ? 'grid-cols-2 gap-x-[clamp(0.65rem,2vw,1.2rem)] gap-y-4 @[32rem]:grid-cols-3 @[51rem]:grid-cols-5'
      : kind === 'topics'
        ? 'mx-auto max-w-[64rem] grid-cols-1 gap-[clamp(0.9rem,2vw,1.35rem)] @[29rem]:grid-cols-2 @[51rem]:grid-cols-3'
        : kind === 'media' || kind === 'audio'
          ? 'gap-5 sm:grid-cols-2 xl:grid-cols-3'
          : kind === 'plans'
            ? 'gap-5 lg:grid-cols-3'
            : kind === 'rows'
              ? 'gap-3'
              : 'gap-4 @[42rem]:grid-cols-2 sm:grid-cols-2';
  return (
    <LoadingRegion label={label} className="@container">
      {heading && <Skeleton className="mb-[0.85rem] h-8 w-36" />}
      <div className={cx('grid', columns)}>
        {Array.from({ length: amount }, (_, index) => (
          <div
            key={index}
            className={cx(
              'overflow-hidden rounded-card border-2 border-edge bg-surface',
              kind === 'books' && 'book-shelf-item',
              kind === 'rows' && 'flex min-h-20 items-center gap-4 p-4',
              kind === 'lessons' &&
                'grid min-h-[8.5rem] grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-4 p-4 sm:p-5',
              kind === 'cards' && 'grid min-h-60 content-start gap-4 p-5',
              kind === 'plans' && 'grid min-h-[34rem] content-start gap-7 p-6'
            )}
          >
            {kind === 'books' ? (
              <>
                <div className="book-cover-placeholder grid grid-cols-2 items-center gap-3 border-b border-line bg-surface-muted p-4">
                  <Skeleton className="h-9" />
                  <Skeleton className="h-16" />
                </div>
                <div className="book-card-footer">
                  <div className="book-card-copy">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                  <span className="book-progress-indicator" data-state="loading">
                    <span className="book-progress-ring">
                      <Skeleton className="size-11 rounded-full" />
                    </span>
                    <span className="book-progress-small">
                      <Skeleton className="h-1 w-full" />
                    </span>
                  </span>
                </div>
              </>
            ) : kind === 'media' || kind === 'audio' || kind === 'topics' ? (
              <>
                <Skeleton
                  className={cx(
                    'w-full rounded-none',
                    kind === 'media'
                      ? 'aspect-video h-auto'
                      : kind === 'audio'
                        ? 'h-24'
                        : 'aspect-[2/1] h-auto max-h-36'
                  )}
                />
                <div
                  className={cx(
                    'grid content-start gap-3 p-4',
                    kind === 'media'
                      ? 'min-h-[13rem]'
                      : kind === 'audio'
                        ? 'min-h-40'
                        : 'min-h-[8rem]'
                  )}
                >
                  <Skeleton className="h-5 w-3/4" />
                  <Lines />
                  <Skeleton className="mt-2 h-2 w-full" />
                </div>
              </>
            ) : kind === 'rows' ? (
              <>
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="grid w-full gap-2">
                  <Skeleton className="w-2/5" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </>
            ) : kind === 'lessons' ? (
              <>
                <Skeleton className="size-10" />
                <div className="grid gap-4">
                  <Skeleton className="h-5 w-5/6" />
                  <Skeleton className="w-3/4" />
                  <Skeleton className="h-3 w-2/5" />
                </div>
              </>
            ) : (
              <>
                <Skeleton className="h-6 w-1/2" />
                {kind === 'plans' && <Skeleton className="my-6 h-10 w-3/4" />}
                <Lines />
                {kind === 'plans' && <Lines />}
                <Skeleton className="mt-5 h-[var(--ctrl-h-md)] w-full" />
              </>
            )}
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
export function ShelfSkeleton({ groups = 1, label }: { groups?: number; label?: string }) {
  return (
    <div className="grid gap-[clamp(1.4rem,2.5vw,2rem)]">
      {Array.from({ length: groups }, (_, i) => (
        <ListSkeleton key={i} kind="books" heading label={label} />
      ))}
    </div>
  );
}
export function CatalogSkeleton({
  grammar = false,
  label,
  count,
  header = true,
}: {
  grammar?: boolean;
  label?: string;
  count?: number;
  header?: boolean;
}) {
  return (
    <div className="@container grid gap-6">
      {header && (
        <LoadingRegion label={label}>
          <Skeleton className="mb-4 h-5 w-56" />
          <Skeleton className="h-10 w-2/5" />
          <Skeleton className="mt-4 w-2/3" />
        </LoadingRegion>
      )}
      {grammar && <PanelSkeleton label={label} className="[&>div>div]:min-h-40" />}
      <ListSkeleton kind={grammar ? 'lessons' : 'topics'} count={count} label={label} />
    </div>
  );
}
export function StudySkeleton({
  label,
  header = true,
  grammar = false,
}: {
  label?: string;
  header?: boolean;
  grammar?: boolean;
}) {
  return (
    <LoadingRegion label={label} className="@container">
      <div className="grid gap-4">
        {header && (
          <>
            <Skeleton className="mb-1 h-5 w-48" />
            <div className="grid gap-3 rounded-t-2xl border border-edge bg-surface p-5 sm:p-5">
              <Skeleton className="w-36" />
              <Skeleton className="h-9 w-3/5" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </>
        )}
        <div className={cx('grid gap-4', grammar && '@[48rem]:grid-cols-[13rem_minmax(0,1fr)]')}>
          {grammar && (
            <div className="hidden content-start gap-5 rounded-card border border-line bg-surface p-4 @[48rem]:grid">
              <Skeleton className="h-6 w-2/3" />
              <Lines />
              <Lines />
            </div>
          )}
          <div className="grid gap-4">
            <div className="flex items-center justify-between gap-4">
              <Skeleton className="h-[var(--segment-h-sm)] w-48" />
              <Skeleton className="h-[var(--ctrl-h-sm)] w-32" />
            </div>
            <div className="grid min-h-[29rem] content-center justify-items-center gap-5 rounded-2xl border border-edge bg-surface-muted p-6">
              <Skeleton className="size-40 sm:size-44" />
              <Skeleton className="h-10 w-40" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-7 w-12" />
              <div className="mt-5 flex w-full justify-center gap-3">
                <Skeleton className="h-[var(--ctrl-h-md)] w-32" />
                <Skeleton className="h-[var(--ctrl-h-md)] w-28" />
              </div>
            </div>
            <Skeleton className="h-[var(--ctrl-h-md)] w-full" />
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
export function MediaLessonSkeleton({ label }: { label?: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="grid gap-4">
        <Skeleton className="h-6 w-3/5" />
        <div className="flex justify-between gap-3">
          <Skeleton className="h-[var(--ctrl-h-md)] w-48" />
          <Skeleton className="h-[var(--ctrl-h-sm)] w-28" />
        </div>
        <div className="grid gap-[18px] lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)]">
          <div className="overflow-hidden rounded-card border border-line bg-surface">
            <Skeleton className="media-player-skeleton aspect-video h-auto min-h-[200px] w-full rounded-none" />
            <div className="grid gap-3 p-4">
              <Skeleton className="h-[var(--ctrl-h-sm)] w-full" />
              <Skeleton className="h-[var(--ctrl-h-xs)] w-4/5" />
              <Skeleton className="mt-3 h-8 w-3/4" />
              <Lines />
              <Skeleton className="h-[var(--ctrl-h-sm)] w-28" />
            </div>
          </div>
          <div className="hidden content-start gap-3 rounded-card border border-line bg-surface p-4 lg:grid">
            <Skeleton className="h-[var(--ctrl-h-xs)] w-3/4" />
            {[0, 1, 2].map(i => (
              <div key={i} className="grid gap-3 rounded-control border border-line p-3">
                <Skeleton className="h-4 w-1/4" />
                <Lines />
              </div>
            ))}
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
export function WritingRoomSkeleton({ label }: { label?: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="overflow-hidden rounded-2xl border border-edge bg-surface">
        <div className="grid gap-3 border-b border-line p-5 sm:p-5">
          <Skeleton className="w-28" />
          <Skeleton className="h-10 w-2/3" />
        </div>
        <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]">
          <div className="grid content-start gap-5">
            <Skeleton className="h-56 w-full" />
            <Lines />
          </div>
          <div className="grid gap-4">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-[24rem] w-full" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-[var(--ctrl-h-md)] w-32 justify-self-end" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
export function LeaderboardSkeleton({ label }: { label?: string }) {
  return (
    <div className="grid gap-5">
      <LoadingRegion label={label}>
        <div className="grid items-end gap-3 sm:grid-cols-3">
          {[1, 0, 2].map(i => (
            <div
              key={i}
              className={cx(
                'grid justify-items-center gap-4 rounded-card border border-edge bg-surface p-4',
                i === 0 ? 'min-h-64' : i === 1 ? 'min-h-56' : 'min-h-56 sm:min-h-52'
              )}
            >
              <Skeleton className="size-14 rounded-full" />
              <Skeleton className="w-3/4" />
              <Skeleton className="h-7 w-16" />
            </div>
          ))}
        </div>
      </LoadingRegion>
      <ListSkeleton kind="rows" count={7} label={label} />
    </div>
  );
}
export function RouteSkeleton({
  kind = 'catalog',
}: {
  kind?:
    | 'catalog'
    | 'grammar'
    | 'study'
    | 'media'
    | 'writing'
    | 'rows'
    | 'cards'
    | 'exam'
    | 'plans'
    | 'leaderboard'
    | 'shelves';
}) {
  return (
    <PageContainer className="@container min-h-[70dvh] py-5">
      {kind === 'exam' ? (
        <ExamRoomSkeleton />
      ) : kind === 'leaderboard' ? (
        <LeaderboardSkeleton />
      ) : kind === 'shelves' ? (
        <ShelfSkeleton groups={2} />
      ) : kind === 'cards' || kind === 'plans' ? (
        <ListSkeleton kind={kind} count={kind === 'plans' ? 3 : 2} heading />
      ) : kind === 'study' ? (
        <StudySkeleton />
      ) : kind === 'media' ? (
        <MediaLessonSkeleton />
      ) : kind === 'writing' ? (
        <WritingRoomSkeleton />
      ) : kind === 'rows' ? (
        <ListSkeleton kind="rows" />
      ) : (
        <CatalogSkeleton grammar={kind === 'grammar'} />
      )}
    </PageContainer>
  );
}

export function ExamRoomSkeleton({ label }: { label?: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="grid min-h-[38rem] content-start gap-5 rounded-card border border-edge bg-surface p-4 sm:p-5">
        <div className="flex justify-between gap-4">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-9 w-24" />
        </div>
        <Skeleton className="h-2 w-full" />
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-80 w-full" />
          <div className="grid content-start gap-5">
            <Lines />
            {[0, 1, 2, 3].map(i => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </div>
        <div className="flex justify-between gap-4">
          <Skeleton className="h-[var(--ctrl-h-md)] w-24" />
          <Skeleton className="h-[var(--ctrl-h-md)] w-24" />
        </div>
      </div>
    </LoadingRegion>
  );
}
export function StatsSkeleton({ label }: { label?: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="grid gap-5">
        <div className="grid gap-4 border-y border-line py-5 sm:grid-cols-3">
          {[0, 1, 2].map(i => (
            <div key={i} className="grid gap-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          ))}
        </div>
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex justify-between gap-5 border-b border-line pb-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
