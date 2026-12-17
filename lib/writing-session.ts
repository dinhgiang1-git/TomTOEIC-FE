import type { WritingAttempt, WritingMutation, WritingSubmission } from './writing-api';
export type WritingTransport = {
  save(id: string, input: WritingMutation, signal: AbortSignal): Promise<WritingAttempt>;
  submit(id: string, input: WritingSubmission, signal: AbortSignal): Promise<WritingAttempt>;
};
export type WritingSessionState = {
  attempt: WritingAttempt;
  text: string;
  dirty: boolean;
  saving: boolean;
  submitting: boolean;
  pendingSubmit: boolean;
  error: 'network' | 'conflict' | 'validation' | null;
};
export function createWritingSession(
  initial: WritingAttempt,
  transport: WritingTransport,
  uuid: () => string
) {
  let attempt = initial;
  let text = initial.text;
  let savedText = initial.text;
  let pendingSave: WritingMutation | null = null;
  let pendingSubmit: WritingSubmission | null = null;
  let saving: Promise<void> | null = null;
  let submitting: Promise<void> | null = null;
  let submittingFlag = false;
  let wantsSubmit = false;
  let expired = initial.status === 'EXPIRED';
  let disposed = false;
  let error: WritingSessionState['error'] = null;
  let state: WritingSessionState;
  const controller = new AbortController();
  const listeners = new Set<() => void>();
  const closed = () => attempt.status === 'SUBMITTED';
  const conflicted = () => error === 'conflict';
  function publish() {
    state = {
      attempt,
      text,
      dirty: text !== savedText || Boolean(pendingSave),
      saving: Boolean(saving),
      submitting: submittingFlag,
      pendingSubmit: wantsSubmit || Boolean(pendingSubmit),
      error,
    };
    if (!disposed) listeners.forEach(listener => listener());
  }
  function fail(cause: unknown) {
    const status =
      cause && typeof cause === 'object' && 'status' in cause ? Number(cause.status) : 0;
    error = [404, 409].includes(status)
      ? 'conflict'
      : [400, 422].includes(status)
        ? 'validation'
        : 'network';
    // A definite validation rejection cannot be retried as an uncertain accepted request.
    if (error === 'validation') {
      pendingSave = null;
      pendingSubmit = null;
      wantsSubmit = false;
    }
  }
  function save(retry = false): Promise<void> {
    if (saving) return saving;
    if (disposed || closed() || expired || pendingSubmit || conflicted() || (error && !retry))
      return Promise.reject(new Error('Save blocked'));
    if (!pendingSave && text === savedText) return Promise.resolve();
    error = null;
    const run = async () => {
      while (!disposed && !expired && (pendingSave || text !== savedText)) {
        if (!pendingSave)
          pendingSave = { text, expectedRevision: attempt.revision, requestId: uuid() };
        const next = await transport.save(attempt.id, pendingSave, controller.signal);
        if (disposed) return;
        savedText = pendingSave.text;
        attempt = next;
        pendingSave = null;
        publish();
      }
    };
    saving = Promise.resolve()
      .then(run)
      .catch(cause => {
        if (!disposed) fail(cause);
        throw cause;
      })
      .finally(() => {
        saving = null;
        publish();
      });
    publish();
    return saving;
  }
  function submit(locale: 'vi' | 'en', timedOut = false, useAi = !timedOut): Promise<void> {
    if (submitting) return submitting;
    if (closed()) return Promise.resolve();
    if (disposed || conflicted()) return Promise.reject(new Error('Reload required'));
    if (!text.trim() && !savedText.trim()) return Promise.reject(new Error('Empty response'));
    if (timedOut) expired = true;
    submittingFlag = true;
    wantsSubmit = true;
    error = null;
    const run = async () => {
      if (!pendingSubmit) {
        if (saving) {
          if (expired) await saving.catch(() => {});
          else await saving;
        }
        if (disposed || conflicted()) throw new Error('Reload required');
        // A previous save may have succeeded on the server: resolve its receipt before using a newer revision.
        if (pendingSave && !expired) await save(true);
        if (disposed || conflicted()) throw new Error('Reload required');
        pendingSubmit = {
          text,
          expectedRevision: attempt.revision,
          requestId: uuid(),
          locale,
          ...(!useAi ? { useAi: false } : {}),
        };
      }
      const next = await transport.submit(attempt.id, pendingSubmit, controller.signal);
      if (disposed) return;
      attempt = next;
      text = next.text;
      savedText = next.text;
      pendingSave = null;
      pendingSubmit = null;
      wantsSubmit = false;
      error = null;
    };
    submitting = Promise.resolve()
      .then(run)
      .catch(cause => {
        if (!disposed) fail(cause);
        throw cause;
      })
      .finally(() => {
        submitting = null;
        submittingFlag = false;
        publish();
      });
    publish();
    return submitting;
  }
  publish();
  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    edit(value: string) {
      if (
        disposed ||
        closed() ||
        expired ||
        submittingFlag ||
        wantsSubmit ||
        pendingSubmit ||
        conflicted()
      )
        return;
      if (value.length > 10000) throw new Error('Response too long');
      text = value;
      if (error === 'validation') error = null;
      publish();
    },
    save: () => save(true),
    submit,
    dispose() {
      disposed = true;
      controller.abort();
      listeners.clear();
    },
  };
}
