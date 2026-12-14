'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Layers, Lightbulb, RotateCcw } from 'lucide-react';
import { splitReadablePoints, type GrammarRole } from '../lib/grammar-studio';
import type { GrammarBlueprint } from '../lib/grammar-studio-api';
import type { GrammarLearningContent } from '../lib/grammar-learning';
import { PatternExampleHighlight } from './pattern-example-highlight';
import { SpeakButton } from './speak-button';
import { Card } from './ui/card';
import { Button } from './ui/button';

export function GrammarFormulaBlueprint({
  formula,
  content,
  blueprint,
  en,
  onQuickCheck,
}: {
  formula: string;
  content: GrammarLearningContent;
  blueprint?: GrammarBlueprint;
  en: boolean;
  onQuickCheck?: () => void;
}) {
  const [role, setRole] = useState<GrammarRole>();
  const [answer, setAnswer] = useState<number>();
  const anchorIndex = blueprint ? (content.exampleKeys?.indexOf(blueprint.anchorExampleId) ?? -1) : 0;
  const anchor = content.examples[anchorIndex] ?? content.examples[0];
  const formulaParts = useMemo(
    () => formula.split(/\s*·\s*/).map(part => part.trim()).filter(Boolean),
    [formula],
  );
  const labels: Record<GrammarRole, string> = {
    keyword: en ? 'Keyword' : 'Từ khóa',
    noun: en ? 'Noun' : 'Danh từ',
    aux: en ? 'Auxiliary' : 'Trợ động từ',
    subject: en ? 'Subject' : 'Chủ ngữ',
    verb: en ? 'Verb' : 'Động từ',
    complement: en ? 'Complement' : 'Bổ ngữ',
  };
  const rulePoints = useMemo(
    () => (blueprint?.bulletRules.length ? blueprint.bulletRules : splitReadablePoints(content.explanation || content.usage || formula)),
    [blueprint, content.explanation, content.usage, formula],
  );
  const quick = blueprint?.quickCheck;

  return (
    <div className="grid gap-4">
      <Card padding="lg" elevation="signature" className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-link">
            <Layers size={15} aria-hidden="true" />
            {blueprint ? (en ? 'Formula blueprint' : 'Bản đồ công thức') : en ? 'Key structure' : 'Cấu trúc cần nhớ'}
          </h2>
          {blueprint && role && (
            <button
              type="button"
              onClick={() => setRole(undefined)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-link/35 bg-accent/55 px-2.5 py-1 text-xs font-semibold text-link transition-colors hover:bg-accent"
            >
              <RotateCcw size={12} aria-hidden="true" />
              {en ? 'Show all slots' : 'Hiện tất cả'}
            </button>
          )}
        </div>

        {blueprint ? (
          <div className="flex flex-wrap items-start gap-2.5" lang="en">
            {blueprint.formulaTokens.map((token, i) => {
              const matched = blueprint.anchorSpans.some(span => span.role === token.role);
              const active = role === token.role;
              const dimmed = Boolean(role) && !active;
              const caption = (en ? token.hintEn : token.hintVi) || labels[token.role];
              return (
                <div key={i} className="inline-flex min-w-[4.25rem] flex-col items-center gap-1.5 text-center">
                  <button
                    type="button"
                    data-role={token.role}
                    data-dimmed={dimmed ? 'true' : undefined}
                    aria-pressed={active}
                    disabled={!matched}
                    className="grammar-formula-token w-full disabled:cursor-default disabled:opacity-65"
                    onMouseEnter={() => {
                      if (matched) setRole(token.role);
                    }}
                    onFocus={() => {
                      if (matched) setRole(token.role);
                    }}
                    onClick={() => {
                      if (matched) setRole(token.role);
                    }}
                  >
                    {token.text}
                  </button>
                  <small className="text-xs leading-tight font-medium text-ink-muted">{caption}</small>
                </div>
              );
            })}
          </div>
        ) : formulaParts.length > 1 ? (
          <ul className="m-0 grid list-none gap-2 p-0" lang="en">
            {formulaParts.map((part, i) => (
              <li
                key={i}
                className="flex items-baseline gap-2.5 rounded-control border border-edge/12 bg-surface-muted/55 px-3.5 py-2 text-learning font-bold text-ink"
              >
                <span aria-hidden="true" className="text-xs font-bold tabular-nums text-link">
                  {i + 1}.
                </span>
                <span className="[overflow-wrap:anywhere]">{part}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-section font-bold leading-snug text-ink [overflow-wrap:anywhere]" lang="en">
            {formula}
          </p>
        )}

        {content.formulaRows ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {content.formulaRows.map(row => (
              <div key={row.verb} className="rounded-control border border-line bg-surface-muted p-3 text-center">
                <p className="m-0 text-sm font-semibold" lang="en">{row.subject}</p>
                <p className="my-1.5 text-2xl font-bold text-link" lang="en">{row.verb}</p>
                <p className="m-0 text-xs text-ink-muted">{row.meaning}</p>
              </div>
            ))}
          </div>
        ) : null}

        {anchor && (
          <div className="book-grid-paper [--book-grid-line:color-mix(in_srgb,var(--app-ink)_4.5%,transparent)] grid gap-2 rounded-control border border-edge/15 bg-paper/90 p-4 sm:px-5 sm:py-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[0.7rem] font-bold uppercase tracking-wider text-ink-muted">
                {en ? 'Anchor example' : 'Ví dụ mẫu'}
              </span>
              <SpeakButton text={anchor.english} audio={anchor.audio} kind="EXAMPLE" iconOnly size="sm" />
            </div>
            <p className="m-0 text-prompt font-semibold leading-snug text-ink" lang="en">
              <PatternExampleHighlight
                text={anchor.english}
                formula={formula}
                spans={blueprint?.anchorSpans}
                activeRole={role}
              />
            </p>
            <p className="m-0 text-ui leading-relaxed text-ink-muted" lang="vi">
              {anchor.vietnamese}
            </p>
          </div>
        )}
      </Card>

      <div className={`grid gap-4 ${blueprint?.mistakes.length ? '@[42rem]:grid-cols-2' : ''}`}>
        <Card padding="md" elevation="flat" className="grid content-start gap-3">
          <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-ink">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-link">
              <Lightbulb size={14} aria-hidden="true" />
            </span>
            {en ? 'When to use it' : 'Dùng khi nào?'}
          </h3>
          {rulePoints.length > 1 ? (
            <ul className="m-0 grid list-none gap-2.5 p-0 text-ui leading-relaxed text-ink/90">
              {rulePoints.map((rule, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-link/75"
                  />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-ui leading-relaxed text-ink/90">{rulePoints[0]}</p>
          )}
        </Card>

        {blueprint?.mistakes.length ? (
          <Card padding="md" elevation="flat" className="grid content-start gap-3 border-danger/35 bg-[color-mix(in_srgb,var(--app-danger)_4%,var(--app-surface))]">
            <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-ink">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-danger/15 text-danger">
                <AlertTriangle size={14} aria-hidden="true" />
              </span>
              {en ? 'Watch this trap' : 'Bẫy hay dính'}
            </h3>
            <div className="grid gap-3">
              {blueprint.mistakes.map((m, i) => (
                <div key={i} className="grid gap-1.5 rounded-control border border-edge/10 bg-surface/90 p-3">
                  <p lang="en" className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-ui">
                    <del className="rounded bg-danger/10 px-1.5 py-0.5 text-danger">{m.wrong}</del>
                    <span aria-hidden="true" className="text-ink-muted">→</span>
                    <strong className="rounded bg-success/12 px-1.5 py-0.5 text-success">✓ {m.right}</strong>
                  </p>
                  <p className="m-0 text-caption leading-relaxed text-ink-muted">{m.reasonVi}</p>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
      </div>

      {quick && (
        <Card padding="md" elevation="flat" className="grid gap-3 border-link/40 bg-[color-mix(in_srgb,var(--app-accent)_22%,var(--app-surface))]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-link">
              <CheckCircle2 size={16} aria-hidden="true" />
              {en ? 'Quick concept check' : 'Kiểm tra nhanh 5 giây'}
            </h3>
            <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-ink-muted">
              {en ? '1 quick question' : '1 câu khởi động'}
            </span>
          </div>
          <p className="m-0 text-ui font-medium text-ink">{quick.promptVi}</p>
          <div className="flex flex-wrap gap-2">
            {quick.options.map((option, i) => (
              <Button
                key={i}
                size="sm"
                disabled={answer === quick.correctIndex}
                pressed={answer === i}
                onClick={() => {
                  setAnswer(i);
                  if (i === quick.correctIndex) onQuickCheck?.();
                }}
              >
                {option}
              </Button>
            ))}
          </div>
          {answer !== undefined && (
            <p
              role="status"
              className={`m-0 rounded-control border px-3 py-2 text-ui ${
                answer === quick.correctIndex
                  ? 'border-success/35 bg-success/10 text-success'
                  : 'border-warning/50 bg-warning/15 text-ink'
              }`}
            >
              <strong>{answer === quick.correctIndex ? (en ? 'Correct! ' : 'Đúng rồi! ') : (en ? 'Try again. ' : 'Thử lại nhé. ')}</strong>
              {quick.explanationVi}
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
