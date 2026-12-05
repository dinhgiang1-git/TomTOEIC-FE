'use client';

import { useState } from 'react';
import { normalizeAnswer } from '../lib/vocabulary';
import { usePreferences } from './preferences-provider';

const acceptedTranslations = ['she prints the agenda every monday', 'she prints the meeting agenda every monday', 'every monday, she prints the agenda', 'every monday she prints the agenda'];

export function GrammarExercise() {
  const { ui } = usePreferences();
  const [translation, setTranslation] = useState('');
  const [checked, setChecked] = useState(false);
  const correct = acceptedTranslations.includes(normalizeAnswer(translation).replace(/[.!?]+$/, ''));

  return <form className="study-panel study-stack" onSubmit={event => { event.preventDefault(); setChecked(true); }}>
    <h2>{ui('translationExercise')}</h2>
    <label className="study-field">
      <span>{ui('translateIntoEnglish')} <span lang="vi">“Cô ấy in chương trình nghị sự vào mỗi thứ Hai.”</span></span>
      <input lang="en" value={translation} onChange={event => { setTranslation(event.target.value); setChecked(false); }} />
    </label>
    <button className="button primary" type="submit" disabled={!translation.trim()}>{ui('checkAnswer')}</button>
    {checked && <div className="study-stack" role="status">
      <p>{correct ? ui('translationCorrect') : ui('translationCompare')}</p>
      <p lang="en"><strong>She prints the agenda every Monday.</strong></p>
      <p>{ui('translationExplanation')}</p>
    </div>}
  </form>;
}
