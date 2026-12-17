export type SessionAnswer = {
  questionId: string;
  selectedKey: string | null;
  durationMs?: number;
  flagged?: boolean;
};
export type SessionMutation = {
  expectedRevision: number;
  requestId: string;
  answers: SessionAnswer[];
};
export type SessionAttempt<TResult> = {
  id: string;
  revision: number;
  questions: { id: string; options: { key: string }[] }[];
  answers: SessionAnswer[];
  result?: TResult | null;
};
export type AnswerTransport<TAttempt, TResult> = {
  save(id: string, input: SessionMutation, signal: AbortSignal): Promise<TAttempt>;
  submit(id: string, input: SessionMutation, signal: AbortSignal): Promise<TResult>;
};
export type AnswerSessionState<TAttempt, TResult> = {
  attempt: TAttempt;
  answers: SessionAnswer[];
  saving: boolean;
  submitting: boolean;
  pendingSubmit: boolean;
  dirtyCount: number;
  error: 'network' | 'conflict' | null;
  result: TResult | null;
};
export function createAnswerSession<TAttempt extends SessionAttempt<TResult>, TResult>(
  initial: TAttempt,
  transport: AnswerTransport<TAttempt, TResult>,
  uuid: () => string
) {
  let attempt = initial;
  const answers = new Map(initial.answers.map(answer => [answer.questionId, { ...answer }]));
  const dirty = new Map<string, SessionAnswer>();
  let pendingSave: SessionMutation | null = null;
  let pendingSubmit: SessionMutation | null = null;
  let saving: Promise<void> | null = null;
  let submitting: Promise<TResult> | null = null;
  let submittingFlag = false;
  let closingExpired = false;
  let error: AnswerSessionState<TAttempt, TResult>['error'] = null;
  let result: TResult | null = initial.result ?? null;
  let disposed = false;
  const controller = new AbortController();
  const listeners = new Set<() => void>();
  let state: AnswerSessionState<TAttempt, TResult>;
  function publish() {
    state = {
      attempt,
      answers: [...answers.values()],
      saving: Boolean(saving),
      submitting: submittingFlag,
      pendingSubmit: Boolean(pendingSubmit),
      dirtyCount: dirty.size + (pendingSave?.answers.length ?? 0),
      error,
      result,
    };
    if (!disposed) listeners.forEach(listener => listener());
  }
  function failed(cause: unknown) {
    error =
      typeof cause === 'object' &&
      cause &&
      'status' in cause &&
      (cause.status === 409 || cause.status === 404)
        ? 'conflict'
        : 'network';
  }
  function save(retry = false): Promise<void> {
    if (saving) return saving;
    if (disposed || result || pendingSubmit || error === 'conflict' || (error && !retry))
      return Promise.reject(new Error('Saving is blocked'));
    if (!pendingSave && !dirty.size) return Promise.resolve();
    error = null;
    const run = async () => {
      while (!disposed && !closingExpired && (pendingSave || dirty.size)) {
        if (!pendingSave) {
          pendingSave = {
            expectedRevision: attempt.revision,
            requestId: uuid(),
            answers: [...dirty.values()].map(item => ({ ...item })),
          };
          dirty.clear();
        }
        const next = await transport.save(attempt.id, pendingSave, controller.signal);
        if (disposed) return;
        attempt = next;
        pendingSave = null;
        publish();
      }
    };
    saving = run()
      .catch(cause => {
        if (!disposed) {
          failed(cause);
          publish();
        }
        throw cause;
      })
      .finally(() => {
        saving = null;
        publish();
      });
    publish();
    return saving;
  }
  function submit(expired: boolean): Promise<TResult> {
    if (submitting) return submitting;
    if (result) return Promise.resolve(result);
    if (disposed || error === 'conflict') return Promise.reject(new Error('Reload required'));
    submittingFlag = true;
    if (expired) closingExpired = true;
    error = null;
    const run = async () => {
      if (!pendingSubmit) {
        if (expired) {
          if (saving) await saving.catch(() => {});
        } else await save(true);
        if (disposed) throw new Error('Session disposed');
        pendingSubmit = { expectedRevision: attempt.revision, requestId: uuid(), answers: [] };
      }
      const value = await transport.submit(attempt.id, pendingSubmit, controller.signal);
      if (!disposed) {
        result = value;
        pendingSubmit = null;
        pendingSave = null;
        dirty.clear();
        error = null;
      }
      return value;
    };
    submitting = run()
      .catch(cause => {
        if (!disposed) failed(cause);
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
    select(answer: SessionAnswer) {
      if (
        disposed ||
        result ||
        submittingFlag ||
        closingExpired ||
        pendingSubmit ||
        error === 'conflict'
      )
        return;
      if (
        !attempt.questions.some(
          question =>
            question.id === answer.questionId &&
            (answer.selectedKey === null ||
              question.options.some(option => option.key === answer.selectedKey))
        )
      )
        throw new Error('Unknown question or option');
      if (
        answer.durationMs != null &&
        (!Number.isInteger(answer.durationMs) ||
          answer.durationMs < 0 ||
          answer.durationMs > 3600000)
      )
        throw new Error('Invalid duration');
      if (answer.flagged != null && typeof answer.flagged !== 'boolean')
        throw new Error('Invalid flag');
      const previous = answers.get(answer.questionId);
      const duration = answer.durationMs ?? previous?.durationMs;
      const flagged = answer.flagged ?? previous?.flagged;
      const copy: SessionAnswer = {
        questionId: answer.questionId,
        selectedKey: answer.selectedKey,
        ...(duration == null ? {} : { durationMs: duration }),
        ...(flagged == null ? {} : { flagged }),
      };
      answers.set(answer.questionId, copy);
      dirty.set(answer.questionId, copy);
      publish();
      if (!error) void save().catch(() => {});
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
