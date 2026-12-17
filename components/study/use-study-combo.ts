'use client';
import { useRef, useState } from 'react';
import { advanceCombo, emptyCombo } from '../../lib/study-feedback';
export function useStudyCombo() {
  const [state, setState] = useState(emptyCombo);
  const current = useRef(emptyCombo),
    seen = useRef(new Set<string>());
  function record(correct: boolean, attemptId?: string) {
    if (attemptId && seen.current.has(attemptId)) return current.current;
    if (attemptId) seen.current.add(attemptId);
    const next = advanceCombo(current.current, correct);
    current.current = next;
    setState(next);
    return next;
  }
  function reset() {
    seen.current.clear();
    current.current = emptyCombo;
    setState(emptyCombo);
  }
  function snapshot() {
    return { state: current.current, seen: [...seen.current] };
  }
  function restore(saved: ReturnType<typeof snapshot>) {
    current.current = saved.state;
    seen.current = new Set(saved.seen);
    setState(saved.state);
  }
  return { ...state, record, reset, snapshot, restore };
}
