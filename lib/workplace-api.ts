'use client';

import { apiUrl, auth } from './auth';
import { ApiError } from './vocabulary-api';

export type WorkplaceIndustry = 'IT' | 'FINANCE' | 'MARKETING' | 'LOGISTICS' | 'INTERVIEW' | 'MEETING';
export type WorkplaceDifficulty = 'B1' | 'B2' | 'C1';
export type TutorGradingMode = 'ai' | 'heuristic';

export type ExamAiExplanation = {
  id: string;
  attemptId: string;
  questionId: string;
  questionNumber: number;
  part: number;
  skillTag: string;
  selectedKey?: string;
  correctKey: string;
  isCorrect: boolean;
  trapAnalysisVi: string;
  correctReasonVi: string;
  grammarTipVi: string;
  memoryHookVi: string;
  mode: TutorGradingMode;
  cached: boolean;
  createdAt: string;
};

export type ScenarioView = {
  id: string;
  slug: string;
  industry: WorkplaceIndustry;
  difficulty: WorkplaceDifficulty;
  title: string;
  titleVi: string;
  roleUser: string;
  rolePartner: string;
  situationVi: string;
  openingMessageEn: string;
  keyPhrases: string[];
  goalVi: string;
};

export type ScenarioListResponse = {
  aiAvailable: boolean;
  items: ScenarioView[];
};

export type TurnView = {
  id: string;
  turnIndex: number;
  speaker: 'USER' | 'PARTNER';
  messageEn: string;
  clarityScore?: number;
  toneScore?: number;
  vocabScore?: number;
  overallScore?: number;
  feedbackVi?: string;
  betterVersionEn?: string;
  gradingMode?: TutorGradingMode;
  createdAt: string;
};

export type SessionDetail = {
  id: string;
  scenario: ScenarioView;
  status: 'ACTIVE' | 'COMPLETED';
  turnCount: number;
  maxTurns: number;
  avgScore: number;
  turns: TurnView[];
  createdAt: string;
  updatedAt: string;
};

export type SessionSummary = {
  id: string;
  scenarioId: string;
  scenarioSlug: string;
  scenarioTitle: string;
  scenarioTitleVi: string;
  industry: WorkplaceIndustry;
  difficulty: WorkplaceDifficulty;
  roleUser: string;
  rolePartner: string;
  status: 'ACTIVE' | 'COMPLETED';
  turnCount: number;
  maxTurns: number;
  avgScore: number;
  createdAt: string;
  updatedAt: string;
};

export type RespondSessionResponse = {
  session: SessionDetail;
  userTurn: TurnView;
  partnerTurn: TurnView;
};

async function workplaceRequest<T>(
  path: string,
  options: { private?: boolean; method?: string; body?: object; signal?: AbortSignal } = {},
): Promise<T> {
  const signal = options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(30000)])
    : AbortSignal.timeout(30000);
  const init: RequestInit = {
    method: options.method ?? 'GET',
    cache: 'no-store',
    signal,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  };
  const response = options.private ? await auth.fetch(path, init) : await fetch(`${apiUrl}${path}`, init);
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    const detail = typeof problem?.detail === 'string' ? problem.detail : `Không thể xử lý yêu cầu AI (${response.status}).`;
    throw new ApiError(response.status, detail);
  }
  return response.status === 204 ? (undefined as T) : (await response.json() as T);
}

export function explainExamQuestion(
  attemptId: string,
  questionId: string,
  signal?: AbortSignal,
): Promise<ExamAiExplanation> {
  return workplaceRequest<ExamAiExplanation>(
    `/api/exams/attempts/${encodeURIComponent(attemptId)}/questions/${encodeURIComponent(questionId)}/explain`,
    { private: true, method: 'POST', signal },
  );
}

export function loadWorkplaceScenarios(
  industry?: WorkplaceIndustry | 'ALL',
  signal?: AbortSignal,
): Promise<ScenarioListResponse> {
  const query = industry && industry !== 'ALL' ? `?industry=${encodeURIComponent(industry)}` : '';
  return workplaceRequest<ScenarioListResponse>(`/api/workplace/scenarios${query}`, {
    private: false,
    signal,
  });
}

export function startWorkplaceSession(scenarioSlug: string, signal?: AbortSignal): Promise<SessionDetail> {
  return workplaceRequest<SessionDetail>('/api/workplace/sessions', {
    private: true,
    method: 'POST',
    body: { scenarioSlug },
    signal,
  });
}

export function respondWorkplaceSession(
  sessionId: string,
  input: { message: string; finish?: boolean; requestId?: string },
  signal?: AbortSignal,
): Promise<RespondSessionResponse> {
  return workplaceRequest<RespondSessionResponse>(
    `/api/workplace/sessions/${encodeURIComponent(sessionId)}/respond`,
    { private: true, method: 'POST', body: input, signal },
  );
}

export function loadMyWorkplaceSessions(limit = 20, signal?: AbortSignal): Promise<{ items: SessionSummary[] }> {
  return workplaceRequest<{ items: SessionSummary[] }>(`/api/workplace/sessions/me?limit=${limit}`, {
    private: true,
    signal,
  });
}

export function loadWorkplaceSession(sessionId: string, signal?: AbortSignal): Promise<SessionDetail> {
  return workplaceRequest<SessionDetail>(`/api/workplace/sessions/${encodeURIComponent(sessionId)}`, {
    private: true,
    signal,
  });
}

export function industryLabel(industry: WorkplaceIndustry, en: boolean): string {
  switch (industry) {
    case 'IT':
      return en ? 'IT & Software' : 'CNTT & Phần mềm';
    case 'FINANCE':
      return en ? 'Finance' : 'Tài chính';
    case 'MARKETING':
      return en ? 'Marketing' : 'Marketing';
    case 'LOGISTICS':
      return en ? 'Logistics' : 'Logistics & Chuỗi cung ứng';
    case 'INTERVIEW':
      return en ? 'Job Interview' : 'Phỏng vấn việc làm';
    case 'MEETING':
      return en ? 'Client Meeting' : 'Họp đối tác';
  }
}
