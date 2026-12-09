'use client';

import Link from 'next/link';
import { BookOpen, Check, ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { GrammarPattern } from '../lib/grammar-patterns';
import { loadGrammarLearning } from '../lib/grammar-api';
import type { GrammarLearningContent } from '../lib/grammar-learning';
import { useGrammarResource } from './use-grammar-resource';
import { ApiFeedback } from './api-feedback';
import { grammarLearningContent } from '../lib/grammar-learning';
import { cx } from '../lib/ui-variants';
import { GrammarPatternPractice } from './grammar-pattern-practice';
import { GrammarStudyNote } from './grammar-study-note';
import { usePreferences } from './preferences-provider';
import { SpeakButton, stopPronunciation } from './speak-button';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ProgressBar } from './ui/progress-bar';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';

function HighlightBe({ text }: { text: string }) {
  return <>{text.split(/\b(am|is|are)\b/gi).map((part, index) => /^(am|is|are)$/i.test(part) ? <mark key={index} className="rounded bg-accent px-1 text-accent-ink">{part}</mark> : part)}</>;
}

export function GrammarPatternStudy({ lessonSlug, lessonTitle, lessonNumber, bookTitle, bookHref, patterns, activeIndex, learnedIndices, onSelect, onBack, onToggleLearned }: {
  lessonSlug: string; lessonTitle: string; lessonNumber: number; bookTitle?: string; bookHref?: string; patterns: GrammarPattern[]; activeIndex: number;
  learnedIndices: number[]; onSelect: (index: number) => void; onBack: () => void; onToggleLearned: () => void;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => en ? english : vi;
  const pattern = patterns[activeIndex];
  const remote = useGrammarResource<GrammarLearningContent>(pattern.apiPath ?? null, loadGrammarLearning);
  const fallbackExamples = pattern.example
    ? [{ english: pattern.example, vietnamese: pattern.translation }]
    : [];
  const content: GrammarLearningContent = pattern.apiPath
    ? remote.data ?? {
        title: pattern.formula,
        goal: '',
        takeaway: pattern.formula,
        explanation: pattern.explanation,
        examples: fallbackExamples,
        exercises: [],
      }
    : grammarLearningContent(lessonSlug, activeIndex, pattern);
  const loadingRemote = !!pattern.apiPath && !remote.data;
  const remoteError = !!pattern.apiPath && !!remote.error && !remote.data;
  const [step, setStep] = useState(0);
  const [exampleIndex, setExampleIndex] = useState(0);
  const patternKey = pattern.apiId ?? pattern.formula;
  const [displayedPattern, setDisplayedPattern] = useState(patternKey);
  // Reset only lesson content; keep the outline and its scroll position mounted.
  if (displayedPattern !== patternKey) {
    setDisplayedPattern(patternKey);
    setStep(0);
    setExampleIndex(0);
  }
  const pendingScroll = useRef<{ x: number; y: number } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const learned = learnedIndices.includes(activeIndex);
  const example = content.examples[exampleIndex] ?? content.examples[0];
  const steps = [label('Hiểu quy tắc', 'Understand'), label('Xem ví dụ', 'Examples'), label('Luyện tập', 'Practise')];
  const learnedCount = learnedIndices.filter(index => index >= 0 && index < patterns.length).length;
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    return () => stopPronunciation();
  }, []);
  useLayoutEffect(() => {
    const position = pendingScroll.current;
    if (position) {
      window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' });
      pendingScroll.current = null;
    }
  }, [activeIndex]);
  function chooseStep(next: number) { stopPronunciation(); setStep(next); }
  function selectPattern(index: number) {
    if (index === activeIndex) return;
    pendingScroll.current = { x: window.scrollX, y: window.scrollY };
    stopPronunciation();
    onSelect(index);
  }
  function patternList() {
    return <ol className="grammar-outline-scroll m-0 grid max-h-[min(28rem,60dvh)] list-none gap-1.5 overflow-x-hidden overflow-y-auto p-1 pe-3">{patterns.map((item, index) => <li key={index}><button type="button" aria-current={activeIndex === index ? 'step' : undefined} onClick={() => selectPattern(index)} className={cx('flex w-full items-start gap-2 rounded-control border px-3 py-2.5 text-start text-sm transition-colors', activeIndex === index ? 'border-link bg-accent text-accent-ink' : 'border-transparent bg-transparent text-ink-muted hover:bg-surface-muted')}><span className="shrink-0 font-bold tabular-nums">{learnedIndices.includes(index) ? <Check size={16} aria-label={label('Đã nắm', 'Learned')} /> : String(index + 1).padStart(2, '0')}</span><span className="min-w-0 flex-1 line-clamp-2 leading-snug">{item.formula}</span></button></li>)}</ol>;
  }
  return <div data-grammar-study className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 [overflow-anchor:none]">
    <header className="grid min-w-0 gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <nav aria-label={label('Điều hướng phân cấp', 'Breadcrumb')} className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-ink-muted">
          <Link href="/" className="text-link underline underline-offset-4">
            {label('Trang chủ', 'Home')}
          </Link>
          <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
          <Link href="/ngu-phap/sach/" className="text-link underline underline-offset-4">
            {label('Bộ ngữ pháp', 'Grammar collection')}
          </Link>
          {bookHref && bookTitle && (
            <>
              <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
              <Link href={bookHref} className="text-link underline underline-offset-4">
                {bookTitle}
              </Link>
            </>
          )}
          <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
          <button type="button" onClick={onBack} className="min-w-0 max-w-full cursor-pointer border-0 bg-transparent p-0 text-start font-inherit text-sm text-link underline underline-offset-4">
            {lessonTitle}
          </button>
        </nav>
        <p className="m-0 shrink-0 text-xs font-semibold text-ink-muted tabular-nums">{label(`Bài ${lessonNumber} · ${activeIndex + 1}/${patterns.length}`, `Lesson ${lessonNumber} · ${activeIndex + 1}/${patterns.length}`)}</p>
      </div>
      <h1 ref={heading} tabIndex={-1} className="m-0 min-h-[2.25rem] text-page font-bold leading-snug outline-none [overflow-wrap:anywhere]">{content.title}</h1>
      <p className="m-0 max-w-[65ch] text-learning text-ink-muted">{content.goal || '\u00A0'}</p>
    </header>
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 @[56rem]:grid-cols-[13rem_minmax(0,1fr)]">
      <aside className="hidden min-w-0 @[56rem]:block" aria-label={label('Các mẫu trong bài', 'Patterns in this lesson')}>
        <div className="mb-3 grid gap-1.5 px-1">
          <h2 className="m-0 text-sm font-bold">{label('Lộ trình bài học', 'Lesson outline')}</h2>
          <p className="m-0 text-xs text-ink-muted">
            {label(`Đang học ${activeIndex + 1}/${patterns.length} · Đã nắm ${learnedCount}`, `Pattern ${activeIndex + 1}/${patterns.length} · Learned ${learnedCount}`)}
          </p>
          <ProgressBar value={activeIndex + 1} max={patterns.length} aria-label={label('Vị trí mẫu đang học', 'Current pattern position')} />
        </div>
        {patternList()}
      </aside>
      <section className="flex min-w-0 flex-col" aria-label={label('Nội dung mẫu ngữ pháp', 'Grammar pattern content')}>
        <details className="mb-3 rounded-control border border-edge bg-surface p-2.5 @[56rem]:hidden"><summary className="cursor-pointer text-sm font-semibold">{label(`Đang học mẫu ${activeIndex + 1}/${patterns.length} · Xem danh sách`, `Pattern ${activeIndex + 1}/${patterns.length} · View outline`)}</summary><div className="mt-3">{patternList()}</div></details>
        <SegmentedControl activeIndex={step} count={3} role="tablist" aria-label={label('Các bước học mẫu câu', 'Learning steps')} className="mb-3 w-full self-start sm:w-fit">
          {steps.map((title, index) => <button key={title} ref={el => { tabs.current[index] = el; }} id={`${id}-tab-${index}`} type="button" disabled={loadingRemote} role="tab" aria-selected={step === index} aria-controls={`${id}-panel-${index}`} tabIndex={step === index ? 0 : -1} onClick={() => chooseStep(index)} onKeyDown={event => {
            if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (step + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
            chooseStep(next); tabs.current[next]?.focus();
          }} className={cx(segmentButtonClass, 'min-h-10 px-2 py-2 text-ui sm:px-4', step === index ? 'text-action-ink' : 'text-ink/85 hover:bg-accent/55 hover:text-accent-ink')}><span className="hidden tabular-nums sm:inline">{index + 1}.</span>{title}</button>)}
        </SegmentedControl>
        {remoteError && <div className="min-h-80"><ApiFeedback error={remote.error} retry={remote.retry} /></div>}
        {/* All panels share one grid row so switching tabs cannot move the footer.
            Inactive panels still size the row, but are inaccessible and unfocusable. */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start" hidden={remoteError}>
        <section role="tabpanel" id={`${id}-panel-0`} aria-labelledby={`${id}-tab-0`} className={cx("col-start-1 row-start-1 min-w-0", step !== 0 && "invisible pointer-events-none")} aria-hidden={step !== 0} inert={step !== 0}>
          <div className="grid gap-4">
            <Card padding="lg" className="grid gap-5">
              <div><p className="mb-2 mt-0 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-link"><Lightbulb size={16} />{label('Điều cần nhớ', 'The key idea')}</p><h2 className="m-0 text-section font-bold">{content.takeaway ?? pattern.formula}</h2></div>
              {content.formulaRows ? <div className="grid gap-2 sm:grid-cols-3">{content.formulaRows.map(row => <div key={row.verb} className="rounded-control border border-line bg-surface-muted p-3 text-center"><p className="m-0 text-sm font-semibold" lang="en">{row.subject}</p><p className="my-2 text-3xl font-bold text-link" lang="en">{row.verb}</p><p className="m-0 text-xs text-ink-muted">{row.meaning}</p></div>)}</div> : null}
              <p className="m-0 max-w-[65ch] text-learning text-ink-muted">{content.explanation ?? pattern.explanation}</p>
            </Card>
            {content.mistake && <Card padding="md" className="grid gap-3 border-danger/40"><h3 className="m-0 text-sm font-bold">{label('Chỗ dễ nhầm', 'A common mistake')}</h3><div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base" lang="en"><del className="text-danger">{content.mistake.wrong}</del><span className="font-semibold text-success">✓ {content.mistake.right}</span></div><p className="m-0 text-sm leading-relaxed text-ink-muted">{content.mistake.reason}</p></Card>}
            {(content.usage || content.tip) && <GrammarStudyNote key={patternKey} usage={content.usage} tip={content.tip} en={en} />}
          </div>
        </section>
        <section role="tabpanel" id={`${id}-panel-1`} aria-labelledby={`${id}-tab-1`} className={cx("col-start-1 row-start-1 min-w-0", step !== 1 && "invisible pointer-events-none")} aria-hidden={step !== 1} inert={step !== 1}>
          <div className="grid gap-4">
            <Card padding="lg" className="grid content-start gap-5">
              <div>
                <p className="mb-2 mt-0 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-link">
                  <BookOpen size={16} aria-hidden="true" />
                  {label('Ví dụ minh họa', 'Examples in context')}
                </p>
                <h2 className="m-0 text-section font-bold">
                  {label('Đọc và nghe ví dụ', 'Read and listen to examples')}
                </h2>
              </div>
              <p className="m-0 max-w-[65ch] text-learning text-ink-muted">
                {label('Chú ý phần được tô nổi bật và đối chiếu với nghĩa tiếng Việt bên dưới.', 'Notice the highlighted words and compare them with the Vietnamese translation below.')}
              </p>
              {example ? (
                <div className="grid gap-3 rounded-control bg-accent/35 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="mb-1 block text-xs font-semibold text-ink-muted tabular-nums">
                        {label(`Ví dụ ${exampleIndex + 1}/${content.examples.length}`, `Example ${exampleIndex + 1}/${content.examples.length}`)}
                      </span>
                      <p className="m-0 text-prompt font-semibold" lang="en">
                        <HighlightBe text={example.english} />
                      </p>
                    </div>
                    <SpeakButton key={exampleIndex} text={example.english} audio={example.audio} kind="EXAMPLE" iconOnly size="sm" />
                  </div>
                  <p className="m-0 text-learning text-ink-muted" lang="vi">
                    {example.vietnamese}
                  </p>
                </div>
              ) : (
                <div className="rounded-control bg-accent/35 p-4 text-sm text-ink-muted">
                  {label('Chưa có ví dụ cho mẫu này.', 'No examples for this pattern yet.')}
                </div>
              )}
            </Card>
            {content.examples.length > 1 && (
              <div className="flex items-center justify-between gap-3">
                <Button size="sm" disabled={exampleIndex === 0} onClick={() => { stopPronunciation(); setExampleIndex(current => current - 1); }}>
                  <ChevronLeft size={16} />{label('Ví dụ trước', 'Previous')}
                </Button>
                <span className="text-sm tabular-nums text-ink-muted">{exampleIndex + 1}/{content.examples.length}</span>
                <Button size="sm" disabled={exampleIndex === content.examples.length - 1} onClick={() => { stopPronunciation(); setExampleIndex(current => current + 1); }}>
                  {label('Ví dụ tiếp', 'Next')}<ChevronRight size={16} />
                </Button>
              </div>
            )}
          </div>
        </section>
        <section role="tabpanel" id={`${id}-panel-2`} aria-labelledby={`${id}-tab-2`} className={cx("col-start-1 row-start-1 min-w-0", step !== 2 && "invisible pointer-events-none")} aria-hidden={step !== 2} inert={step !== 2}>{!loadingRemote ? <GrammarPatternPractice key={activeIndex} content={content} learned={learned} onLearned={() => { if (!learned) onToggleLearned(); }} /> : <div className="min-h-[17.5rem]"><ApiFeedback error={remote.error} retry={remote.retry} /></div>}</section>
        </div>
      </section>
    </div>
  </div>;
}
