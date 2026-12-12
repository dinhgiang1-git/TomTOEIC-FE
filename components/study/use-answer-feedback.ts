'use client';
import { useCallback, useEffect } from 'react';
import { usePreferences } from '../preferences-provider';
import { playStudySound, preloadStudyAudio, stopStudyAudio } from '../../lib/study-audio';
import type { CelebrationTier } from '../../lib/study-feedback';
export function useAnswerFeedback() {
  const { preferences } = usePreferences();
  const enabled = preferences.soundEffects !== false;
  useEffect(() => {
    if (enabled) preloadStudyAudio(); else stopStudyAudio();
    const hidden=()=>{if(document.hidden)stopStudyAudio();};document.addEventListener('visibilitychange',hidden);
    return () => { stopStudyAudio();document.removeEventListener('visibilitychange',hidden); };
  },[enabled]);
  const playCorrect=useCallback((combo=1)=>{if(enabled)void playStudySound('correct',combo);},[enabled]);
  const playPartial=useCallback(()=>{if(enabled)void playStudySound('partial');},[enabled]);
  const playRedemption=useCallback(()=>{if(enabled)void playStudySound('redemption');},[enabled]);
  const playIncorrect=useCallback(()=>{if(enabled)void playStudySound('incorrect');},[enabled]);
  const playComplete=useCallback((tier:CelebrationTier)=>{if(enabled)void playStudySound(tier);},[enabled]);
  const play=useCallback((correct:boolean,combo=1)=>{if(correct)playCorrect(combo);else playIncorrect();},[playCorrect,playIncorrect]);
  return { play, playPartial, playRedemption, playCorrect, playIncorrect, playComplete, stop: stopStudyAudio };
}
