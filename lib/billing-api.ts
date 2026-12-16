'use client';

import { apiUrl, auth } from './auth';
import { ApiError } from './vocabulary-api';

export type BillingTier = 'FREE' | 'PRO' | 'INTENSIVE';
export type PlanCode = 'PREMIUM_MONTHLY' | 'PREMIUM_QUARTERLY' | 'PREMIUM_YEARLY' | 'PRO_MONTHLY' | 'PRO_QUARTERLY' | 'PRO_YEARLY' | 'INTENSIVE_MONTHLY' | (string & {});
export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
export type SubscriptionStatus = 'ACTIVE' | 'REVOKED';

export type PlanView = {
  code: PlanCode;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  descriptionEn: string;
  priceVnd: number;
  durationDays: number;
  tier: 'PRO' | 'INTENSIVE';
  aiDailyLimit: number;
};

export type BillingPlansResponse = {
  plans: PlanView[];
  stubMode: boolean;
};

export type Entitlement = {
  tier: BillingTier;
  activeUntil?: string;
  aiDailyLimit: number;
  canAccessPremiumExams: boolean;
};

export type SubscriptionView = {
  id: string;
  orderId?: string;
  tier: 'PRO' | 'INTENSIVE';
  aiDailyLimit: number;
  startsAt: string;
  endsAt: string;
  status: SubscriptionStatus;
  createdAt: string;
};

export type OrderView = {
  id: string;
  planCode: PlanCode;
  planNameVi: string;
  planNameEn: string;
  tier: 'PRO' | 'INTENSIVE';
  durationDays: number;
  amountVnd: number;
  provider: string;
  providerOrderCode: string;
  checkoutUrl?: string;
  qrCode?: string;
  status: OrderStatus;
  stubMode: boolean;
  paidAt?: string;
  createdAt: string;
  expiresAt: string;
};

export type BillingMeResponse = {
  entitlement: Entitlement;
  subscriptions: SubscriptionView[];
  orders: OrderView[];
  stubMode: boolean;
};

const billingListeners = new Set<() => void>();

export function notifyBillingChanged(): void {
  billingListeners.forEach(listener => listener());
}

export function subscribeBillingChanged(listener: () => void): () => void {
  billingListeners.add(listener);
  return () => {
    billingListeners.delete(listener);
  };
}

async function billingRequest<T>(
  path: string,
  options: { private?: boolean; method?: string; body?: object; signal?: AbortSignal } = {},
): Promise<T> {
  const signal = options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(20000)])
    : AbortSignal.timeout(20000);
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
    const detail = typeof problem?.detail === 'string' ? problem.detail : `Không thể xử lý yêu cầu thanh toán (${response.status}).`;
    throw new ApiError(response.status, detail);
  }
  return response.status === 204 ? (undefined as T) : (await response.json() as T);
}

export function loadBillingPlans(signal?: AbortSignal): Promise<BillingPlansResponse> {
  return billingRequest<BillingPlansResponse>('/api/billing/plans', { private: false, signal });
}

export function loadBillingMe(signal?: AbortSignal): Promise<BillingMeResponse> {
  return billingRequest<BillingMeResponse>('/api/billing/me', { private: true, signal });
}

export function createBillingOrder(planCode: string, signal?: AbortSignal): Promise<OrderView> {
  return billingRequest<OrderView>('/api/billing/orders', {
    private: true,
    method: 'POST',
    body: { planCode },
    signal,
  });
}

export function loadBillingOrder(orderId: string, signal?: AbortSignal): Promise<OrderView> {
  return billingRequest<OrderView>(`/api/billing/orders/${encodeURIComponent(orderId)}`, {
    private: true,
    signal,
  });
}

export function simulatePayOrder(orderId: string, signal?: AbortSignal): Promise<OrderView> {
  return billingRequest<OrderView>(`/api/billing/orders/${encodeURIComponent(orderId)}/simulate-pay`, {
    private: true,
    method: 'POST',
    signal,
  });
}

export function formatVnd(amount: number, en: boolean): string {
  return `${new Intl.NumberFormat(en ? 'en-GB' : 'vi-VN').format(amount)}₫`;
}

export function formatBillingDate(iso: string, en: boolean): string {
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));
}

export function tierLabel(tier: BillingTier, en: boolean): string {
  if (tier === 'INTENSIVE') return 'Premium';
  if (tier === 'PRO') return 'Plus';
  return en ? 'Free' : 'Miễn phí';
}
