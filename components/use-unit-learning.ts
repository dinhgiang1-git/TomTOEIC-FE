'use client';

import { useEffect, useRef, useState } from 'react';
import { type Topic, type Word } from '../lib/content';
import { vocabularyRequest, ApiError, type WordState } from '../lib/vocabulary-api';
import { useApiResource } from './use-api-resource';
import { useProgress } from './progress-provider';
import { checkVocabularyForPoints } from '../lib/leaderboard-api';

export function useUnitLearning(topic: Topic) {
  const { user, progress, ready, saveLesson } = useProgress();
  const remote = Boolean(topic.unitId && user);
  const resource = useApiResource<WordState[]>(
    remote ? `/me/units/${topic.unitId}/states` : null,
    true,
    user?.id
  );
  const identity = `${user?.id ?? 'guest'}:${topic.unitId}`;
  const generation = useRef(identity);
  generation.current = identity;
  const [overrides, setOverrides] = useState<{
    identity: string;
    values: Record<string, WordState>;
  }>({ identity, values: {} });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error>();
  const lock = useRef(false);
  const [reward, setReward] = useState({ identity, points: 0 });
  const resetPoints = () => setReward({ identity, points: 0 });
  useEffect(() => {
    setOverrides({ identity, values: {} });
    setError(undefined);
  }, [identity, resource.data]);
  const states = Object.fromEntries((resource.data ?? []).map(state => [state.wordId, state]));
  if (overrides.identity === identity) Object.assign(states, overrides.values);
  const saved = progress.lessons[topic.slug]?.value;
  const known = (word: Word) =>
    remote
      ? (states[word.id!]?.known ?? false)
      : (saved?.knownWords?.[word.id ?? word.term] ?? false);

  async function update(words: Word[], patch: { known?: boolean }) {
    if (lock.current || !ready || (remote && !resource.data)) return false;
    if (!remote) {
      if (patch.known !== undefined) {
        const knownWords = { ...saved?.knownWords };
        words.forEach(word => {
          knownWords[word.id ?? word.term] = patch.known!;
        });
        const stored = saveLesson(topic.slug, {
          ...(saved ?? { stage: 'cards', card: 0, question: 0, answers: {} }),
          knownWords,
        });
        if (!stored) {
          setError(new Error('Local progress could not be saved'));
          return false;
        }
        setError(undefined);
      }
      return true;
    }
    lock.current = true;
    setSaving(true);
    setError(undefined);
    const operation = identity;
    try {
      for (const word of words) {
        if (generation.current !== operation) return false;
        const state = await vocabularyRequest<WordState>(
          `/me/units/${topic.unitId}/words/${word.id}/state`,
          {
            private: true,
            method: 'PUT',
            body: { known: known(word), flagged: states[word.id!]?.flagged ?? false, ...patch },
          }
        );
        if (generation.current !== operation) return false;
        setOverrides(current => ({
          identity,
          values: {
            ...(current.identity === identity ? current.values : {}),
            [state.wordId]: state,
          },
        }));
      }
      return true;
    } catch (error) {
      if (generation.current === operation)
        setError(error instanceof Error ? error : new Error('Save failed'));
      return false;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  async function grade(
    word: Word,
    mode: 'choice' | 'typing' | 'fill' | 'dictation',
    answer: string,
    localCorrect: boolean,
    durationMs?: number,
    selectedOptionId?: string
  ): Promise<boolean | undefined> {
    if (!remote) {
      if (localCorrect && !(await update([word], { known: true }))) return undefined;
      return localCorrect;
    }
    if (lock.current || !ready || !resource.data || !word.id) return undefined;
    lock.current = true;
    setSaving(true);
    setError(undefined);
    const operation = identity;
    try {
      const result = await checkVocabularyForPoints(
        word.id,
        mode,
        answer,
        durationMs,
        topic.unitId,
        selectedOptionId
      );
      if (generation.current !== operation) return undefined;
      let state = result.state;
      if (!state && result.correct) {
        // Older APIs grade correctly but do not persist/return mastery. Use the
        // existing state API only after the server's verdict, never client correctness.
        const currentStates = await vocabularyRequest<WordState[]>(
          `/me/units/${topic.unitId}/states`,
          { private: true }
        );
        if (generation.current !== operation) return undefined;
        if (!Array.isArray(currentStates)) throw new ApiError(502, 'Invalid vocabulary states');
        const existing = currentStates.find(item => item.wordId === word.id);
        if (existing && (existing.unitId !== topic.unitId || typeof existing.flagged !== 'boolean'))
          throw new ApiError(502, 'Mismatched vocabulary state');
        state = existing?.known
          ? existing
          : await vocabularyRequest<WordState>(`/me/units/${topic.unitId}/words/${word.id}/state`, {
              private: true,
              method: 'PUT',
              body: { known: true, flagged: existing?.flagged ?? false },
            });
        if (generation.current !== operation) return undefined;
      }
      if (state) {
        if (
          state.wordId !== word.id ||
          state.unitId !== topic.unitId ||
          (result.correct && !state.known)
        )
          throw new ApiError(502, 'Mismatched vocabulary state');
        setOverrides(current => ({
          identity,
          values: {
            ...(current.identity === identity ? current.values : {}),
            [state.wordId]: state,
          },
        }));
      } else if (result.correct) throw new ApiError(502, 'Vocabulary progress was not confirmed');
      if (Number.isFinite(result.pointsAwarded) && result.pointsAwarded > 0)
        setReward(current => ({
          identity,
          points: (current.identity === identity ? current.points : 0) + result.pointsAwarded,
        }));
      return result.correct;
    } catch (cause) {
      if (generation.current === operation)
        setError(cause instanceof Error ? cause : new Error('Save failed'));
      return undefined;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return {
    pointsEarned: reward.identity === identity ? reward.points : 0,
    resetPoints,
    known,
    update,
    grade,
    saving,
    ready: ready && (!remote || Boolean(resource.data)),
    error: error ?? resource.error,
    saveError: error,
    loadError: resource.error,
    retry: resource.retry,
    remote,
  };
}
