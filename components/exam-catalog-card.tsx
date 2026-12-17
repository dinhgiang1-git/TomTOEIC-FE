import { usePremiumPrompt } from './premium-prompt';
import { PremiumMark } from './premium-mark';
import Link from 'next/link';
import { ArrowRight, Clock3, ListChecks, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '../lib/ui-variants';

type ExamCatalogCardProps = {
  collection: string;
  title: string;
  number: number;
  minutes: number;
  questions: number;
  attempts: string;
  status: string;
  details?: ReactNode;
  active?: boolean;
  completed?: boolean;
  locked?: boolean;
  action: string;
  en: boolean;
  href?: string;
  onOpen?: () => void;
  disabled?: boolean;
  returnId: string;
};

function AnswerSheet({ number }: { number: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -right-1 -top-4 grid w-[4.8rem] rotate-[13deg] gap-1.5 rounded-md border border-current bg-surface px-2.5 pb-3 pt-5 opacity-25"
    >
      <span className="h-0.5 w-6 rounded bg-current" />
      {[0, 1, 2, 3].map(row => (
        <span key={row} className="flex justify-between">
          {[0, 1, 2, 3].map(col => (
            <i
              key={col}
              className={cx(
                'size-2 rounded-full border border-current',
                col === (number + row * 3) % 4 && 'bg-current'
              )}
            />
          ))}
        </span>
      ))}
    </span>
  );
}

export function ExamCatalogCard(props: ExamCatalogCardProps) {
  const promptPremium = usePremiumPrompt();
  const {
    collection,
    title,
    number,
    minutes,
    questions,
    attempts,
    status,
    details,
    active,
    completed,
    locked,
    action,
    en,
    href,
    onOpen,
    disabled,
    returnId,
  } = props;
  const collectionTitle = title.match(/^TOEIC LR Collection\s+(\d+)\s+Test\s+(\d+)$/i);
  const heading = collectionTitle
    ? `${en ? 'Collection' : 'Bộ'} ${collectionTitle[1]} · ${en ? 'Test' : 'Đề'} ${collectionTitle[2].padStart(2, '0')}`
    : title;
  const className =
    'return-highlight-card notebook-card group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-edge/35 bg-surface p-0 text-left text-ink no-underline disabled:cursor-wait disabled:opacity-60';
  const content = (
    <>
      <span
        className={cx(
          'relative isolate grid min-h-[7rem] content-center gap-1 overflow-hidden border-b border-edge/10 px-4 py-4',
          active
            ? 'bg-link/10'
            : completed
              ? 'bg-[var(--app-answer-correct-bg)]/40'
              : 'bg-surface-muted/60'
        )}
      >
        <span className="absolute inset-0 -z-10 text-link">
          <AnswerSheet number={number} />
        </span>
        <span className="pr-8 text-xs font-semibold tracking-wide text-ink-muted">
          {collection}
        </span>
        <strong title={title} className="notebook-card-heading relative text-xl leading-snug">
          <span className="notebook-card-mark">{heading}</span>
        </strong>
      </span>
      <span className="grid grid-cols-2 divide-x divide-line px-4 py-3 text-ui">
        <span className="inline-flex items-center gap-2">
          <Clock3 size={16} className="shrink-0 text-link" aria-hidden="true" />
          {minutes} {en ? 'min' : 'phút'}
        </span>
        <span className="inline-flex items-center justify-end gap-2">
          <ListChecks size={16} className="shrink-0 text-link" aria-hidden="true" />
          {questions} {en ? 'questions' : 'câu'}
        </span>
      </span>
      <span className="mx-4 flex items-center gap-2 border-t border-line pt-2.5 text-caption text-ink-muted">
        <Users size={15} className="shrink-0" aria-hidden="true" />
        {attempts}
      </span>
      <span className="mt-auto flex flex-wrap items-center justify-between gap-2 px-4 pb-3 pt-3">
        <span className="grid gap-0.5 text-xs text-ink-muted">
          <span className={active ? 'font-semibold text-link' : ''}>
            {locked ? <PremiumMark /> : status}
          </span>
          {details && (
            <span className="inline-flex flex-wrap items-center gap-2 tabular-nums">{details}</span>
          )}
        </span>
        <span
          className={cx(
            'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-caption font-semibold',
            active ? 'bg-link text-surface' : 'bg-link/10 text-link group-hover:bg-link/15'
          )}
        >
          {action}
          <ArrowRight size={14} aria-hidden="true" />
        </span>
      </span>
    </>
  );
  return href ? (
    <Link
      aria-haspopup={locked ? 'dialog' : undefined}
      onClick={locked ? event => promptPremium('exam', title, event) : undefined}
      href={href}
      prefetch={false}
      data-return-card={returnId}
      className={className}
    >
      {content}
    </Link>
  ) : (
    <button
      type="button"
      data-return-open
      data-return-card={returnId}
      className={className}
      onClick={onOpen}
      disabled={disabled}
    >
      {content}
    </button>
  );
}
