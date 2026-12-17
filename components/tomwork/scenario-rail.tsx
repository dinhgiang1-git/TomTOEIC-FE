'use client';

import type { ScenarioView } from '../../lib/workplace-api';
import { cx } from '../../lib/ui-variants';
import { PremiumMark } from '../premium-mark';
import { avatarToneByIndustry, initialsFor } from './tomwork-shared';

type Props = {
  scenarios: ScenarioView[];
  selectedSlug: string;
  en: boolean;
  isLocked: (id: string) => boolean;
  onSelect: (item: ScenarioView) => void;
};

export function ScenarioRail({ scenarios, selectedSlug, en, isLocked, onSelect }: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);

  return (
    <aside className="flex min-h-0 flex-col border-b border-line bg-surface-muted/40 lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-ink-muted">
          {t('Tình huống nhập vai', 'Scenarios')}
        </span>
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-line bg-surface px-1.5 text-[11px] font-bold tabular-nums text-ink-muted">
          {scenarios.length}
        </span>
      </div>

      <div className="notebook-scroll max-h-56 flex-1 overflow-y-auto lg:max-h-none">
        <div
          className="divide-y divide-line/70"
          aria-label={t('Chọn tình huống', 'Choose scenario')}
        >
          {scenarios.map(item => {
            const selected = item.slug === selectedSlug;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                aria-current={selected ? 'true' : undefined}
                className={cx(
                  'relative flex w-full cursor-pointer items-start gap-3 border-0 px-3.5 py-3 text-left font-inherit transition-colors',
                  selected ? 'bg-accent/55 text-ink' : 'bg-transparent text-ink hover:bg-surface/80'
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'mt-0.5 inline-grid h-9 w-9 shrink-0 place-items-center rounded-full border text-xs font-extrabold tracking-tight',
                    avatarToneByIndustry[item.industry]
                  )}
                >
                  {initialsFor(item.rolePartner)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-ink">{item.rolePartner}</span>
                    {isLocked(item.id) && <PremiumMark />}
                    <span className="shrink-0 rounded border border-edge/18 bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink-muted">
                      {item.difficulty}
                    </span>
                  </div>
                  <p className="m-0 mt-0.5 truncate text-[13px] font-semibold text-ink">
                    {item.title}
                  </p>
                  <p className="m-0 mt-0.5 truncate text-[11.5px] text-ink-muted">{item.titleVi}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
