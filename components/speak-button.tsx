'use client';

import { Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePreferences } from './preferences-provider';
import { selectVoice } from '../lib/preferences';

export function SpeakButton({ text, dialect = 'en-US', slow = false, label, shortcut = false }: {
  shortcut?: boolean;
  text: string;
  dialect?: 'en-US' | 'en-GB';
  slow?: boolean;
  label?: string;
}) {
  const reading = useRef<SpeechSynthesisUtterance | null>(null);
  const [error, setError] = useState<'speechUnsupported' | 'speechFailed' | null>(null);
  const { preferences, ui } = usePreferences();

  useEffect(() => {
    if (!shortcut) return;
    let controlOnly = false;
    function down(event: KeyboardEvent) {
      if (event.key === 'Control' && !event.repeat) controlOnly = true;
      else controlOnly = false;
    }
    function up(event: KeyboardEvent) {
      if (event.key !== 'Control') return;
      const play = controlOnly;
      controlOnly = false;
      if (play && !document.querySelector('dialog[open]')) speak();
    }
    function reset() { controlOnly = false; }
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
    };
  });

  useEffect(() => () => {
    if (!reading.current) return;
    reading.current.onend = null;
    reading.current.onerror = null;
    window.speechSynthesis.cancel();
    reading.current = null;
  }, [text, dialect, slow]);

  function speak() {
    setError(null);
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setError('speechUnsupported');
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
        setError('speechFailed');
      }
    };
    speech.speak(utterance);
  }

  return <div className="speech-control">
    <button type="button" className="button secondary" onClick={speak}><Volume2 size={17} aria-hidden="true" /> {label ?? ui('listen')}</button>
    {error && <p className="notice" role="status">{ui(error)}</p>}
  </div>;
}
