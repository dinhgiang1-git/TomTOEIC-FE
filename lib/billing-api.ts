'use client';

import { apiUrl, auth } from './auth';
import { ApiError } from './vocabulary-api';

export type BillingTier = 'FREE' | 'PRO' | 'INTENSIVE';
export type PlanCode =
  | 'PREMIUM_SPRINT_7D'
  | 'PREMIUM_MONTHLY'
  | 'PREMIUM_QUARTERLY'
  | 'PREMIUM_YEARLY'
  | 'SQUAD_QUARTERLY_3'
  | 'SQUAD_YEARLY_3'
  | 'AI_TOPUP_500'
  | 'AI_TOPUP_1500'
  | 'PRO_MONTHLY'
  | 'PRO_QUARTERLY'
  | 'PRO_YEARLY'
  | 'INTENSIVE_MONTHLY'
  | (string & {});
export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
export type SubscriptionStatus = 'ACTIVE' | 'REVOKED';

type Balance = {
  dailyLimit: number; dailyUsed: number; periodLimit: number | null; periodUsed: number;
  remaining: number; nextResetAt: string;
};
export type CreditBalance = {
  dailyLimit: number;
  dailyUsed: number;
  periodLimit: number | null;
  periodUsed: number;
  topupRemaining: number;
  allowanceRemaining: number;
  remaining: number;
  nextResetAt: string;
  weights?: Record<string, number>;
};
export type DailyPassStatus = {
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  nextResetAt: string;
};
export type UnlockPassResponse = {
  kind: string;
  contentId: string;
  slug: string;
  unlockedUntil: string;
  passes: DailyPassStatus;
};
export type SprintCreditStatus = {
  eligible: boolean;
  discountVnd: number;
  expiresAt?: string;
  sourceOrderId?: string;
};
export type EarlyRenewalStatus = {
  eligible: boolean;
  expiresAt?: string;
  quarterlyBonusDays: number;
  yearlyBonusDays: number;
};
export type Usage = {
  dictionaryAvailable?: boolean; studyAvailable?: boolean;
  policyVersion: number; planCode: string; activeUntil?: string; paidThrough?: string;
  dayResetAt: string; periodResetAt?: string; study: Balance; translation: Balance;
  credits?: CreditBalance;
};
export type PlanView = {
  dictionaryAvailable?: boolean; studyAvailable?: boolean;
  terms?: {
    policyVersion: number; studyDaily: number; translationDaily: number;
    studyPeriod: number | null; translationPeriod: number | null; periodDays: number;
    creditDaily?: number; creditPeriod?: number | null;
  };
  code: PlanCode;
  nameVi: string;
  nameEn: string;
  descriptionVi: string;
  descriptionEn: string;
  priceVnd: number;
  durationDays: number;
  tier: 'PRO' | 'INTENSIVE';
  aiDailyLimit: number;
  planType?: 'SUBSCRIPTION' | 'TOPUP' | 'SQUAD' | string;
  creditAmount?: number;
  upgradeDiscountVnd?: number;
  effectivePriceVnd?: number;
  seatCount?: number;
  giftPassCount?: number;
};

export type BillingPlansResponse = {
  library?: {kind:string; free:number; premium:number}[];
  freeTerms?: PlanView['terms'];
  plans: PlanView[];
  stubMode: boolean;
  sprintCredit?: SprintCreditStatus;
  sprintOfferEligible?: boolean;
  earlyRenewal?: EarlyRenewalStatus;
};

export type Entitlement = {
  tier: BillingTier;
  activeUntil?: string;
  paidThrough?: string;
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
  discountVnd?: number;
  planType?: string;
  creditAmount?: number;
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
  usage?: Usage;
  entitlement: Entitlement;
  subscriptions: SubscriptionView[];
  orders: OrderView[];
  stubMode: boolean;
  dailyPass?: DailyPassStatus;
  sprintCredit?: SprintCreditStatus;
  earlyRenewal?: EarlyRenewalStatus;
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

export function loadBillingPlans(signal?: AbortSignal, signedIn = false): Promise<BillingPlansResponse> {
  return billingRequest<BillingPlansResponse>('/api/billing/plans', { private: signedIn, signal });
}

export function loadUsage(signal: AbortSignal): Promise<Usage> {
  return billingRequest<Usage>('/api/billing/usage',{private:true,signal});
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

export function cancelBillingOrder(orderId: string, signal?: AbortSignal): Promise<OrderView> {
  return billingRequest<OrderView>(`/api/billing/orders/${encodeURIComponent(orderId)}/cancel`, {
    private: true,
    method: 'POST',
    signal,
  });
}

export function loadDailyPasses(signal?: AbortSignal): Promise<DailyPassStatus> {
  return billingRequest<DailyPassStatus>('/api/billing/passes', { private: true, signal });
}

export function unlockWithDailyPass(
  kind: string,
  contentId: string,
  signal?: AbortSignal,
): Promise<UnlockPassResponse> {
  return billingRequest<UnlockPassResponse>('/api/billing/passes/unlock', {
    private: true,
    method: 'POST',
    body: { kind, contentId },
    signal,
  });
}

export type MyReferralView = {
  status: 'PENDING' | 'QUALIFIED';
  referralCode: string;
  referrerName: string;
  refereeRewardDays: number;
  qualifiedAt?: string;
};

export type GiftPassView = {
  id: string;
  code: string;
  passType: 'FRIEND_GIFT_7D' | 'SQUAD_SEAT';
  durationDays: number;
  status: 'AVAILABLE' | 'REDEEMED' | 'REVOKED' | 'EXPIRED';
  expiresAt: string;
  redeemedAt?: string;
  createdAt: string;
};

export type GrowthSummary = {
  referralCode: string;
  invitedTotal: number;
  qualifiedCount: number;
  rewardDaysEarned: number;
  rewardDaysCap: number;
  referrerRewardDays: number;
  refereeRewardDays: number;
  myReferral?: MyReferralView | null;
  giftPasses: GiftPassView[];
};

export type ReferralPreview = {
  valid: boolean;
  code: string;
  referrerName?: string;
  refereeRewardDays: number;
  referrerRewardDays: number;
};

export type GiftPreview = {
  valid: boolean;
  code: string;
  passType?: 'FRIEND_GIFT_7D' | 'SQUAD_SEAT';
  durationDays: number;
  status: string;
  ownerName?: string;
  expiresAt?: string;
};

export type ReferralActionResponse = {
  status: string;
  qualified: boolean;
  refereeRewardDays: number;
  referrerRewardDays: number;
  message: string;
};

export type RedeemGiftResponse = {
  code: string;
  passType: string;
  durationDays: number;
  subscription: SubscriptionView;
  entitlement: Entitlement;
};

export function loadGrowthSummary(signal?: AbortSignal): Promise<GrowthSummary> {
  return billingRequest<GrowthSummary>('/api/growth/summary', { private: true, signal });
}

export function previewReferralCode(code: string, signal?: AbortSignal): Promise<ReferralPreview> {
  return billingRequest<ReferralPreview>(`/api/growth/referrals/preview?code=${encodeURIComponent(code)}`, {
    private: false,
    signal,
  });
}

export function applyReferralCode(code: string, signal?: AbortSignal): Promise<ReferralActionResponse> {
  return billingRequest<ReferralActionResponse>('/api/growth/referrals/apply', {
    private: true,
    method: 'POST',
    body: { code },
    signal,
  });
}

export function qualifyReferral(signal?: AbortSignal): Promise<ReferralActionResponse> {
  return billingRequest<ReferralActionResponse>('/api/growth/referrals/qualify', {
    private: true,
    method: 'POST',
    signal,
  });
}

export function previewGiftPass(code: string, signal?: AbortSignal): Promise<GiftPreview> {
  return billingRequest<GiftPreview>(`/api/growth/gifts/preview?code=${encodeURIComponent(code)}`, {
    private: false,
    signal,
  });
}

export function redeemGiftPass(code: string, signal?: AbortSignal): Promise<RedeemGiftResponse> {
  return billingRequest<RedeemGiftResponse>('/api/growth/gifts/redeem', {
    private: true,
    method: 'POST',
    body: { code },
    signal,
  });
}

export type PlanRevenueRow = {
  planCode: string;
  planNameVi: string;
  planType: string;
  paidOrders: number;
  grossVnd: number;
  discountVnd: number;
};

export type FeatureUsageRow = {
  feature: string;
  usedCalls: number;
  releasedCalls: number;
  pointsUsed: number;
  estimatedVnd: number;
};

export type AdminGrowthAnalytics = {
  windowDays: number;
  totalPaidOrders: number;
  totalGrossVnd: number;
  totalDiscountVnd: number;
  activePremiumUsers: number;
  sprintBuyers: number;
  sprintUpgraders: number;
  dailyPassRedemptions: number;
  dailyPassLearners: number;
  referralsTotal: number;
  referralsQualified: number;
  referralRewardDays: number;
  giftPassesMinted: number;
  giftPassesRedeemed: number;
  squadSeatsMinted: number;
  squadSeatsRedeemed: number;
  estimatedAiCostVnd: number;
  estimatedGrossMarginPct: number;
  revenueByPlan: PlanRevenueRow[];
  aiUsageByFeature: FeatureUsageRow[];
};

export function loadAdminBillingAnalytics(days = 30, signal?: AbortSignal): Promise<AdminGrowthAnalytics> {
  return billingRequest<AdminGrowthAnalytics>(`/api/admin/billing/analytics?days=${encodeURIComponent(days)}`, {
    private: true,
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
