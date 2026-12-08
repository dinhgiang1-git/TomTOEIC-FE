'use client';

import { useCallback, useEffect, useRef } from 'react';

export function useAnswerFeedback() {
  const sounds = useRef<{ correct: HTMLAudioElement; incorrect: HTMLAudioElement } | null>(null);
  const stop = useCallback(() => {
    if (!sounds.current) return;
    for (const sound of Object.values(sounds.current)) { sound.pause(); sound.currentTime = 0; }
  }, []);
  useEffect(() => {
    const correct = new Audio('/sounds/answer-correct.wav');
    const incorrect = new Audio('/sounds/answer-incorrect.wav');
    for (const sound of [correct, incorrect]) { sound.preload = 'auto'; sound.volume = 0.35; }
    sounds.current = { correct, incorrect };
    return () => { stop(); sounds.current = null; };
  }, [stop]);
  const play = useCallback((correct: boolean) => {
    stop();
    const sound = correct ? sounds.current?.correct : sounds.current?.incorrect;
    // Sound is optional: browser playback restrictions must not block marking an answer.
    if (sound) void sound.play().catch(() => {});
  }, [stop]);
  return { play, stop };
}
