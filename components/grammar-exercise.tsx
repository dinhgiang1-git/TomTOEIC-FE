'use client';

import { useState } from 'react';
import { normalizeAnswer } from '../lib/vocabulary';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Field } from './ui/field';

const acceptedTranslations = [
  'she prints the agenda every monday',
  'she prints the meeting agenda every monday',
  'every monday, she prints the agenda',
  'every monday she prints the agenda',
];

export function GrammarExercise() {
  const { ui } = usePreferences();
  const [translation, setTranslation] = useState('');
  const [checked, setChecked] = useState(false);
  const correct = acceptedTranslations.includes(
    normalizeAnswer(translation).replace(/[.!?]+$/, '')
  );

  return (
    <Card padding="lg">
      <form
        className="grid gap-[0.85rem]"
        onSubmit={event => {
          event.preventDefault();
          setChecked(true);
        }}
      >
        <h2 className="m-0 font-ui text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]">
          {ui('translationExercise')}
        </h2>
        <Field
          label={
            <>
              {ui('translateIntoEnglish')}{' '}
              <span lang="vi">“Cô ấy in chương trình nghị sự vào mỗi thứ Hai.”</span>
            </>
          }
        >
          <input
            lang="en"
            value={translation}
            onChange={event => {
              setTranslation(event.target.value);
              setChecked(false);
            }}
            className="min-h-11 w-full rounded-control border-2 border-edge bg-surface px-[0.65rem] py-[0.45rem]"
          />
        </Field>
        <Button
          variant="primary"
          type="submit"
          disabled={!translation.trim()}
          className="justify-self-start"
        >
          {ui('checkAnswer')}
        </Button>
        {checked && (
          <div className="grid gap-[0.85rem]" role="status">
            <p className="m-0">{correct ? ui('translationCorrect') : ui('translationCompare')}</p>
            <p className="m-0" lang="en">
              <strong>She prints the agenda every Monday.</strong>
            </p>
            <p className="m-0">{ui('translationExplanation')}</p>
          </div>
        )}
      </form>
    </Card>
  );
}
