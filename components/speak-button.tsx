'use client';

import { Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePreferences } from './preferences-provider';
import { selectVoice } from '../lib/preferences';

export function SpeakButton({ text, dialect = 'en-US', slow = false, label = 'Nghe phát âm' }: {
  text: string;
  dialect?: 'en-US' | 'en-GB';
  slow?: boolean;
  label?: string;
}) {
  const reading = useRef<SpeechSynthesisUtterance | null>(null);
  const [error, setError] = useState('');
  const { preferences } = usePreferences();

  useEffect(() => () => {
    if (!reading.current) return;
    reading.current.onend = null;
    reading.current.onerror = null;
    window.speechSynthesis.cancel();
    reading.current = null;
  }, [text, dialect, slow]);

  function speak() {
    setError('');
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setError('Trình duyệt này chưa hỗ trợ đọc văn bản.');
      return;
    }
    const speech = window.speechSynthesis;
    speech.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = dialect;
    const voice = selectVoice(speech.getVoices(), dialect, preferences.voice);
    if (voice) utterance.voice = voice;
    utterance.rate = slow ? .72 : .92;
    reading.current = utterance;
    utterance.onend = () => { if (reading.current === utterance) reading.current = null; };
    utterance.onerror = event => {
      if (reading.current === utterance) reading.current = null;
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        setError('Không phát được âm thanh. Hãy kiểm tra giọng đọc tiếng Anh trên thiết bị rồi thử lại.');
      }
    };
    speech.speak(utterance);
  }

  return <div className="speech-control">
    <button type="button" className="button secondary" onClick={speak}><Volume2 size={17} aria-hidden="true" /> {label}</button>
    {error && <p className="notice" role="status">{error}</p>}
  </div>;
}
