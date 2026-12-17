'use client';

import { Award, Check, CheckCircle2, Copy, Lightbulb, Sparkles } from 'lucide-react';
import type { RefObject } from 'react';
import type { SpeakingAttempt } from '../../lib/speaking-api';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { ProgressBar } from '../ui/progress-bar';
import { formatSpeakingDate } from './speaking-shared';

type Props = {
  attempt: SpeakingAttempt;
  en: boolean;
  copiedImproved: boolean;
  onCopyImproved: (text: string) => void;
  sectionRef: RefObject<HTMLElement | null>;
};

export function SpeakingResultCard({
  attempt,
  en,
  copiedImproved,
  onCopyImproved,
  sectionRef,
}: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="speaking-result-heading"
      className="grid gap-5 rounded-[16px] border-2 border-edge bg-surface p-5 shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)] sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div className="grid gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent" size="md">
              <Award size={14} aria-hidden="true" />
              CEFR {attempt.cefrLevel}
            </Badge>
            <Badge tone={attempt.gradingMode === 'ai' ? 'success' : 'neutral'} size="md">
              {attempt.gradingMode === 'ai' ? 'AI Coach' : 'Heuristic Rubric'}
            </Badge>
            <span className="rounded-md border border-line bg-surface-muted/70 px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-muted">
              {attempt.wordsPerMinute} WPM · {attempt.durationSeconds}s
            </span>
          </div>
          <h2
            id="speaking-result-heading"
            className="m-0 font-[family-name:var(--app-font-ui)] text-lg font-bold text-ink"
          >
            {t('Kết quả chấm điểm', 'Grading result')} · {attempt.promptTitle}
          </h2>
          <p className="m-0 text-xs text-ink-muted">{formatSpeakingDate(attempt.createdAt, en)}</p>
        </div>
        <div className="rounded-xl border-2 border-edge bg-surface-muted/45 px-5 py-3 text-center">
          <p className="m-0 text-[11px] font-bold uppercase tracking-[0.06em] text-ink-muted">
            TOEIC Speaking
          </p>
          <p className="m-0 mt-0.5 text-[2.15rem] font-extrabold leading-none tabular-nums text-link">
            {attempt.overallScore}
            <span className="text-sm font-semibold text-ink-muted">/200</span>
          </p>
        </div>
      </header>

      {/* 4 Rubric Sub-scores */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: t('Phát âm', 'Pronunciation'), value: attempt.pronunciationScore },
          { label: t('Ngữ pháp', 'Grammar'), value: attempt.grammarScore },
          { label: t('Từ vựng', 'Vocabulary'), value: attempt.vocabularyScore },
          { label: t('Mạch lạc', 'Coherence'), value: attempt.coherenceScore },
        ].map(metric => (
          <div
            key={metric.label}
            className="grid gap-2 rounded-xl border border-line bg-surface-muted/35 p-3.5"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold text-ink">{metric.label}</span>
              <strong className="text-sm tabular-nums text-ink">{metric.value}/100</strong>
            </div>
            <ProgressBar value={metric.value} max={100} aria-label={metric.label} />
          </div>
        ))}
      </div>

      {/* Coach Feedback */}
      <div className="rounded-xl border border-line bg-surface-muted/35 p-4">
        <h3 className="mb-1.5 mt-0 font-[family-name:var(--app-font-ui)] text-sm font-bold text-ink">
          {t('Nhận xét tổng quan', 'Coach feedback')}
        </h3>
        <p className="m-0 text-ui leading-relaxed text-ink">{attempt.feedbackVi}</p>
      </div>

      {/* Strengths & Improvements */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--app-answer-correct-edge)]/40 bg-[var(--app-answer-correct-bg)] p-4">
          <h3 className="mb-2 mt-0 flex items-center gap-1.5 font-[family-name:var(--app-font-ui)] text-sm font-bold text-[var(--app-answer-correct-ink)]">
            <CheckCircle2 size={16} aria-hidden="true" />
            {t('Điểm mạnh', 'Strengths')}
          </h3>
          <ul className="m-0 grid list-disc gap-1.5 pl-5 text-ui text-ink">
            {attempt.strengthsVi.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-line bg-surface-muted/45 p-4">
          <h3 className="mb-2 mt-0 flex items-center gap-1.5 font-[family-name:var(--app-font-ui)] text-sm font-bold text-ink">
            <Lightbulb size={16} className="text-link" aria-hidden="true" />
            {t('Cần cải thiện', 'Focus next')}
          </h3>
          <ul className="m-0 grid list-disc gap-1.5 pl-5 text-ui text-ink">
            {attempt.improvementsVi.map((imp, i) => (
              <li key={i}>{imp}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Improved Native-like Sample */}
      {attempt.improvedSample && (
        <div className="grid gap-2.5 rounded-xl border border-line bg-surface-muted/35 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 flex items-center gap-1.5 font-[family-name:var(--app-font-ui)] text-sm font-bold text-link">
              <Sparkles size={15} aria-hidden="true" />
              {t('Phiên bản nâng cấp tự nhiên hơn', 'Improved native-like version')}
            </h3>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => onCopyImproved(attempt.improvedSample)}
            >
              {copiedImproved ? (
                <Check size={13} aria-hidden="true" />
              ) : (
                <Copy size={13} aria-hidden="true" />
              )}
              {copiedImproved ? t('Đã chép', 'Copied') : t('Chép câu mẫu', 'Copy sample')}
            </Button>
          </div>
          <p lang="en" className="m-0 text-[0.95rem] leading-[1.72] text-ink">
            {attempt.improvedSample}
          </p>
        </div>
      )}
    </section>
  );
}
