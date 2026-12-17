import type { DiagnosticAttempt, DiagnosticResult } from './assessment-api';
import {
  createAnswerSession,
  type AnswerSessionState,
  type AnswerTransport,
} from './answer-session';

export type DiagnosticSessionState = AnswerSessionState<DiagnosticAttempt, DiagnosticResult>;
export function createDiagnosticSession(
  initial: DiagnosticAttempt,
  transport: AnswerTransport<DiagnosticAttempt, DiagnosticResult>,
  uuid: () => string
) {
  return createAnswerSession<DiagnosticAttempt, DiagnosticResult>(initial, transport, uuid);
}
