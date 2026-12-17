'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  loadBillingMe,
  subscribeBillingChanged,
  type Entitlement,
  type Usage,
} from '../lib/billing-api';

type CacheEntry = {
  owner: string;
  version: number;
  entitlement: Entitlement | null;
  usage?: Usage;
  failed: boolean;
};

type InflightEntry = {
  key: string;
  controller: AbortController;
  promise: Promise<void>;
};

let storeVersion = 0;
let cachedEntry: CacheEntry | null = null;
let inflightRequest: InflightEntry | null = null;
let billingUnsubscribe: (() => void) | null = null;
const storeListeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of storeListeners) listener();
}

export function invalidateEntitlementCache() {
  storeVersion += 1;
  if (inflightRequest) {
    inflightRequest.controller.abort();
    inflightRequest = null;
  }
  notifyListeners();
}

function attachBillingSubscription() {
  if (billingUnsubscribe) return;
  billingUnsubscribe = subscribeBillingChanged(() => {
    invalidateEntitlementCache();
  });
}

function ensureEntitlementLoaded(userId: string) {
  attachBillingSubscription();
  const version = storeVersion;
  const key = `${userId}:${version}`;
  if (cachedEntry && cachedEntry.owner === userId && cachedEntry.version === version) return;
  if (inflightRequest && inflightRequest.key === key) return;

  if (inflightRequest) {
    inflightRequest.controller.abort();
    inflightRequest = null;
  }

  const controller = new AbortController();
  const promise = loadBillingMe(controller.signal)
    .then(data => {
      if (controller.signal.aborted || storeVersion !== version) return;
      cachedEntry = {
        owner: userId,
        version,
        entitlement: data.entitlement ?? null,
        usage: data.usage,
        failed: false,
      };
    })
    .catch(() => {
      if (controller.signal.aborted || storeVersion !== version) return;
      cachedEntry = { owner: userId, version, entitlement: null, usage: undefined, failed: true };
    })
    .finally(() => {
      if (inflightRequest?.controller === controller) inflightRequest = null;
      if (!controller.signal.aborted && storeVersion === version) notifyListeners();
    });

  inflightRequest = { key, controller, promise };
}

export function resetEntitlementStore() {
  if (inflightRequest) {
    inflightRequest.controller.abort();
    inflightRequest = null;
  }
  cachedEntry = null;
  storeVersion = 0;
  if (billingUnsubscribe) {
    billingUnsubscribe();
    billingUnsubscribe = null;
  }
  storeListeners.clear();
}

export function useEntitlementState(userId?: string | null) {
  const [, setTick] = useState(0);
  const retry = useCallback(() => {
    invalidateEntitlementCache();
  }, []);

  useEffect(() => {
    const listener = () => setTick(value => value + 1);
    storeListeners.add(listener);
    attachBillingSubscription();
    if (userId) ensureEntitlementLoaded(userId);
    return () => {
      storeListeners.delete(listener);
      if (storeListeners.size === 0 && inflightRequest) {
        inflightRequest.controller.abort();
        inflightRequest = null;
      }
    };
  }, [userId]);

  const version = storeVersion;
  // Re-trigger load whenever storeVersion bumps (e.g. billing changed or retry clicked).
  useEffect(() => {
    if (userId) ensureEntitlementLoaded(userId);
  }, [userId, version]);

  // Never reuse another account's access while a new request is in flight.
  const current =
    userId && cachedEntry?.owner === userId && cachedEntry.version === version ? cachedEntry : null;
  const entitlement = current?.entitlement ?? null;

  useEffect(() => {
    if (!entitlement?.activeUntil) return;
    const remaining = Date.parse(entitlement.activeUntil) - Date.now();
    if (!(remaining > 0)) return;
    const timer = window.setTimeout(retry, Math.min(remaining + 100, 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [entitlement, retry]);

  return {
    entitlement,
    usage: current?.usage,
    loading: Boolean(userId && !current),
    error: Boolean(current && (current.failed || !entitlement)),
    retry,
  };
}

export function useEntitlement(userId?: string | null): Entitlement | null {
  return useEntitlementState(userId).entitlement;
}
