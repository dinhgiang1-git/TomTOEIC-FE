'use client';

import { auth, type AuthUser } from './auth';
import type { BillingMeResponse, BillingTier } from './billing-api';

export type AdminAccountItem = {
  id: string;
  displayName: string;
  email: string;
  role: AuthUser['role'];
  createdAt: string;
  status: 'ACTIVE' | 'DEACTIVATED';
  googleLinked: boolean;
  tier: BillingTier;
  events30d: number;
  lastActiveAt: string | null;
};

export type AdminAccountsResponse = {
  accounts: {
    total: number;
    newThisWeek: number;
    google: number;
    deactivated: number;
  };
  signedIn: number;
  recent: AdminAccountItem[];
  totalFiltered: number;
  page: number;
  pageSize: number;
};

export type MonitoringDailyPoint = {
  date: string;
  signups: number;
  activeLearners: number;
  learningEvents: number;
  paidOrders: number;
  revenueVnd: number;
};

export type MonitoringDomainActivity = {
  domain: string;
  events: number;
  learners: number;
  accuracyPct: number | null;
};

export type MonitoringContentInventory = {
  vocabBooks: number;
  vocabWords: number;
  grammarBooks: number;
  grammarPatterns: number;
  grammarExercises: number;
  grammarMcq: number;
  listeningVideos: number;
  listeningCues: number;
  listeningCueFlags: number;
  examTestsPublished: number;
  examTestsTotal: number;
  examQuestions: number;
  writingPromptsPublished: number;
  speakingPromptsPublished: number;
  workplaceScenariosActive: number;
  diagnosticQuestionsActive: number;
};

export type MonitoringRecentOrder = {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  planCode: string;
  planNameVi: string;
  amountVnd: number;
  provider: string;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | string;
  paidAt: string | null;
  createdAt: string;
};

export type MonitoringTopLearner = {
  userId: string;
  displayName: string;
  email: string;
  tier: BillingTier;
  eventsCount: number;
  lastActiveAt: string | null;
};

export type AdminMonitoringSnapshot = {
  windowDays: number;
  generatedAt: string;
  accounts: {
    total: number;
    newInWindow: number;
    newThisWeek: number;
    googleLinked: number;
    deactivated: number;
    activeSessions: number;
    activePremium: number;
  };
  engagement: {
    dau: number;
    wau: number;
    activeInWindow: number;
    totalEvents: number;
    examAttempts: number;
    writingAttempts: number;
    speakingAttempts: number;
    workplaceSessions: number;
  };
  dailySeries: MonitoringDailyPoint[];
  domainActivity: MonitoringDomainActivity[];
  contentInventory: MonitoringContentInventory;
  recentOrders: MonitoringRecentOrder[];
  topLearners: MonitoringTopLearner[];
};

export type AdminAccountsQuery = {
  page?: number;
  size?: number;
  q?: string;
  role?: string;
  status?: string;
  tier?: string;
};

async function adminGet<T>(path: string, signal?: AbortSignal): Promise<T | 'denied'> {
  const merged = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
    : AbortSignal.timeout(20000);
  const res = await auth.fetch(path, { signal: merged });
  if (res.status === 401 || res.status === 403) return 'denied';
  if (!res.ok) throw new Error(`Admin request failed (${res.status})`);
  return (await res.json()) as T;
}

export function loadAdminMonitoring(
  days: 7 | 30 | 90,
  signal?: AbortSignal
): Promise<AdminMonitoringSnapshot | 'denied'> {
  return adminGet<AdminMonitoringSnapshot>(`/api/admin/monitoring?days=${days}`, signal);
}

export function loadAdminAccounts(
  query: AdminAccountsQuery,
  signal?: AbortSignal
): Promise<AdminAccountsResponse | 'denied'> {
  const params = new URLSearchParams();
  params.set('page', String(query.page ?? 0));
  params.set('size', String(query.size ?? 12));
  if (query.q?.trim()) params.set('q', query.q.trim());
  if (query.role && query.role !== 'ALL') params.set('role', query.role);
  if (query.status && query.status !== 'ALL') params.set('status', query.status);
  if (query.tier && query.tier !== 'ALL') params.set('tier', query.tier);
  return adminGet<AdminAccountsResponse>(`/api/admin/overview?${params.toString()}`, signal);
}

export async function loadAdminUserBilling(
  userId: string,
  signal?: AbortSignal
): Promise<BillingMeResponse> {
  const merged = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
    : AbortSignal.timeout(20000);
  const res = await auth.fetch(`/api/admin/billing/users/${encodeURIComponent(userId)}`, {
    signal: merged,
  });
  if (!res.ok) throw new Error(`Could not load user billing (${res.status})`);
  return (await res.json()) as BillingMeResponse;
}
