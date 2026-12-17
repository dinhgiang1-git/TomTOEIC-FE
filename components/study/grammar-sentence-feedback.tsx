import type { GrammarMcq, GrammarMcqResult } from '../../lib/grammar-mcq-api';
import { SpeakButton } from '../speak-button';
export function GrammarSentenceFeedback({
  question,
  result,
  selected,
}: {
  question: GrammarMcq;
  result?: GrammarMcqResult;
  selected?: number;
}) {
  const answer = result
    ? question.options.find(option => option.index === result.correctIndex)?.text
    : undefined;
  const wrong =
    result && !result.correct
      ? question.options.find(option => option.index === selected)?.text
      : undefined;
  const full = result ? question.before + answer + question.after : '';
  return (
    <div className="flex min-h-20 items-start gap-2">
      <h3 className="m-0 min-w-0 flex-1 text-xl leading-relaxed" lang="en">
        {question.before}
        <span
          className="grammar-blank"
          data-answered={Boolean(result) || undefined}
          data-wrong={Boolean(wrong) || undefined}
        >
          {['______', ...question.options.map(option => option.text)].map((text, index) => (
            <span key={index} className="grammar-blank-sizer" aria-hidden="true">
              {text}
            </span>
          ))}
          {result ? (
            <>
              <span className="grammar-blank-correct grammar-blank-snap" aria-hidden="true">
                {answer}
              </span>
              {wrong && (
                <del className="grammar-blank-strike" aria-hidden="true">
                  {wrong}
                </del>
              )}
              <span className="sr-only">{answer}</span>
            </>
          ) : (
            <span className="grammar-blank-placeholder">______</span>
          )}
        </span>
        {question.after}
      </h3>
      <span className="inline-flex w-11 shrink-0 justify-center">
        {result && <SpeakButton text={full} iconOnly size="sm" />}
      </span>
    </div>
  );
}
