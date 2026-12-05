'use client';

import { useState } from 'react';
import { normalizeAnswer } from '../lib/vocabulary';

const acceptedTranslations = ['she prints the agenda every monday', 'she prints the meeting agenda every monday', 'every monday, she prints the agenda', 'every monday she prints the agenda'];

export function GrammarExercise() {
  const [translation, setTranslation] = useState('');
  const [checked, setChecked] = useState(false);
  const correct = acceptedTranslations.includes(normalizeAnswer(translation).replace(/[.!?]+$/, ''));

  return <form className="study-panel study-stack" onSubmit={event => { event.preventDefault(); setChecked(true); }}>
    <h2>Bài tập dịch</h2>
    <label className="study-field">
      <span>Dịch sang tiếng Anh: “Cô ấy in chương trình nghị sự vào mỗi thứ Hai.”</span>
      <input lang="en" value={translation} onChange={event => { setTranslation(event.target.value); setChecked(false); }} />
    </label>
    <button className="button primary" type="submit" disabled={!translation.trim()}>Đối chiếu đáp án</button>
    {checked && <div className="study-stack" role="status">
      <p>{correct ? 'Bạn đã viết đúng mẫu câu.' : 'Hãy so sánh câu của bạn với một cách dịch mẫu bên dưới.'}</p>
      <p lang="en"><strong>She prints the agenda every Monday.</strong></p>
      <p>Sau <strong lang="en">she</strong>, dùng <strong lang="en">prints</strong> trong câu khẳng định.</p>
    </div>}
  </form>;
}
