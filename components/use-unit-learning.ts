'use client';

import { useEffect, useRef, useState } from 'react';
import { type Topic, type Word } from '../lib/content';
import { vocabularyRequest, type WordState } from '../lib/vocabulary-api';
import { useApiResource } from './use-api-resource';
import { useProgress } from './progress-provider';

export function useUnitLearning(topic: Topic) {
  const { user, progress, ready, saveLesson } = useProgress();
  const remote = Boolean(topic.unitId && user);
  const resource = useApiResource<WordState[]>(remote ? `/me/units/${topic.unitId}/states` : null, true, user?.id);
  const identity = `${user?.id ?? 'guest'}:${topic.unitId}`;
  const generation = useRef(identity);
  generation.current = identity;
  const [overrides, setOverrides] = useState<{ identity: string; values: Record<string, WordState> }>({ identity, values: {} });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error>();
  const lock = useRef(false);
  useEffect(() => { setOverrides({ identity, values: {} }); setError(undefined); }, [identity, resource.data]);
  const states = Object.fromEntries((resource.data ?? []).map(state => [state.wordId, state]));
  if (overrides.identity === identity) Object.assign(states, overrides.values);
  const saved = progress.lessons[topic.slug]?.value;
  const known = (word: Word) => remote ? states[word.id!]?.known ?? false : saved?.knownWords?.[word.id ?? word.term] ?? false;

  async function update(words: Word[], patch: { known?: boolean }) {
    if (lock.current || !ready || (remote && !resource.data)) return false;
    if (!remote) {
      if (patch.known !== undefined) {
        const knownWords = { ...saved?.knownWords };
        words.forEach(word => { knownWords[word.id ?? word.term] = patch.known!; });
        saveLesson(topic.slug, { ...(saved ?? { stage: 'cards', card: 0, question: 0, answers: {} }), knownWords });
      }
      return true;
    }
    lock.current = true; setSaving(true); setError(undefined);
    const operation = identity;
    try {
      for (const word of words) {
        if (generation.current !== operation) return false;
        const state = await vocabularyRequest<WordState>(`/me/units/${topic.unitId}/words/${word.id}/state`, {
          private: true, method: 'PUT', body: { known: known(word), flagged: states[word.id!]?.flagged ?? false, ...patch },
        });
        if (generation.current !== operation) return false;
        setOverrides(current => ({ identity, values: { ...(current.identity === identity ? current.values : {}), [state.wordId]: state } }));
      }
      return true;
    } catch (error) {
      if (generation.current === operation) setError(error instanceof Error ? error : new Error('Save failed'));
      return false;
    } finally { lock.current = false; setSaving(false); }
  }
  return { known, update, saving, ready: ready && (!remote || Boolean(resource.data)), error: error ?? resource.error, retry: resource.retry, remote };
}
