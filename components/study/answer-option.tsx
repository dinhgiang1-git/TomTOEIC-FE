import { Check, X } from 'lucide-react';
import { answerOptionStates, cx, type AnswerOptionState } from '../../lib/ui-variants';
import { Button } from '../ui/button';

export function AnswerOption({
  index,
  label,
  lang,
  state,
  disabled,
  correctLabel,
  incorrectLabel,
  onSelect,
}: {
  index: number;
  label: string;
  lang: string;
  state: AnswerOptionState | undefined;
  disabled: boolean;
  correctLabel: string;
  incorrectLabel: string;
  onSelect: () => void;
}) {
  return (
    <Button
      variant="secondary"
      size="lg"
      disabled={disabled}
      data-result={state}
      onClick={onSelect}
      className={cx(
        'justify-start gap-3 text-start disabled:opacity-100',
        state
          ? answerOptionStates[state]
          : disabled &&
              'disabled:border-line disabled:bg-transparent disabled:text-ink-muted disabled:opacity-65 disabled:shadow-none'
      )}
    >
      {state === 'correct' || state === 'missed' ? (
        <span className="inline-grid h-7 w-7 shrink-0 place-items-center">
          <Check size={20} strokeWidth={2.5} aria-label={correctLabel} />
        </span>
      ) : state === 'incorrect' ? (
        <span className="inline-grid h-7 w-7 shrink-0 place-items-center">
          <X size={20} strokeWidth={2.5} aria-label={incorrectLabel} />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={cx(
            'inline-grid h-7 w-7 shrink-0 place-items-center rounded-[0.38rem] border text-ui',
            disabled ? 'border-line text-ink-muted' : 'border-edge'
          )}
        >
          {index + 1}
        </span>
      )}
      <span lang={lang} className="text-learning leading-[1.55]">
        {label}
      </span>
    </Button>
  );
}
