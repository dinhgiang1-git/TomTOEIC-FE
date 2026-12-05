'use client';

import { useState } from 'react';
import type { Word } from '../lib/content';
import { normalizeAnswer } from '../lib/vocabulary';
import { SpeakButton } from './speak-button';

export function ListeningPractice({ words }: { words: Word[] }) {
  const [mode, setMode] = useState<'shadow' | 'dictation'>('shadow');
  const [dialect, setDialect] = useState<'en-US' | 'en-GB'>('en-US');
  const [slow, setSlow] = useState(false);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [checked, setChecked] = useState(false);
  const word = words[index];
  const spokenAnswer = (value: string) => normalizeAnswer(value.replace(/[.?!,;:]/g, ''));
  const correct = spokenAnswer(input) === spokenAnswer(word.example);

  function move(next: number) {
    setIndex(next);
    setInput('');
    setChecked(false);
  }

  return <section className="study-panel study-stack" aria-labelledby="listening-title">
    <div className="section-head">
      <h2 id="listening-title">Câu {index + 1}/{words.length}</h2>
      <div className="actions" role="group" aria-label="Chế độ luyện nghe">
        <button type="button" className="button secondary" aria-pressed={mode === 'shadow'} onClick={() => setMode('shadow')}>Nghe–nhại</button>
        <button type="button" className="button secondary" aria-pressed={mode === 'dictation'} onClick={() => setMode('dictation')}>Chép chính tả</button>
      </div>
    </div>
    <div className="actions">
      <label className="study-field"><span>Giọng đọc</span>
        <select value={dialect} onChange={event => setDialect(event.target.value as 'en-US' | 'en-GB')}>
          <option value="en-US">Anh–Mỹ</option><option value="en-GB">Anh–Anh</option>
        </select>
      </label>
      <label className="study-checkbox"><input type="checkbox" checked={slow} onChange={event => setSlow(event.target.checked)} /> Đọc chậm</label>
    </div>
    <SpeakButton text={word.example} dialect={dialect} slow={slow} label="Nghe câu" />
    {mode === 'shadow' ? <div className="practice-result study-stack">
      <p>Nghe cách đọc, rồi nói theo nhịp và trọng âm của câu.</p>
      <p lang="en"><strong>{word.example}</strong></p>
      <p>{word.translation}</p>
    </div> : <form className="study-stack" onSubmit={event => { event.preventDefault(); setChecked(true); }}>
      <label className="study-field"><span>Gõ câu bạn nghe</span>
        <textarea lang="en" rows={3} value={input} onChange={event => { setInput(event.target.value); setChecked(false); }} />
      </label>
      <button className="button primary" type="submit" disabled={!input.trim()}>Kiểm tra câu</button>
      {checked && <div className="practice-result study-stack" role="status">
        <p className={correct ? 'answer-right' : 'answer-wrong'}>{correct ? 'Chính xác.' : 'So sánh với câu đúng bên dưới.'}</p>
        <p lang="en"><strong>{word.example}</strong></p>
        <p>{word.translation}</p>
      </div>}
    </form>}
    <div className="actions">
      <button type="button" className="button secondary" disabled={index === 0} onClick={() => move(index - 1)}>Câu trước</button>
      <button type="button" className="button secondary" disabled={index + 1 === words.length} onClick={() => move(index + 1)}>Câu tiếp</button>
    </div>
  </section>;
}
