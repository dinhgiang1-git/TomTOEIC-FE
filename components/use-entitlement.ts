'use client';

import { useCallback, useEffect, useState } from 'react';
import { loadBillingMe, subscribeBillingChanged, type Entitlement } from '../lib/billing-api';

type Snapshot = { owner: string; version: number; entitlement: Entitlement | null };

export function useEntitlementState(userId?: string | null) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => setVersion(v => v + 1), []);
  useEffect(() => subscribeBillingChanged(retry), [retry]);

  useEffect(() => {
    if (!userId) {
      setSnapshot(undefined);
      return;
    }
    const controller = new AbortController();
    function save(entitlement: Entitlement | null) {
      if (!controller.signal.aborted && userId) setSnapshot({ owner: userId, version, entitlement });
    }
    loadBillingMe(controller.signal)
      .then(data => save(data.entitlement ?? null))
      .catch(() => save(null));
    return () => controller.abort();
  }, [userId, version]);

  // Never reuse another account's access while a new request is in flight.
  const current = userId && snapshot?.owner === userId && snapshot.version === version ? snapshot : null;
  const entitlement = current?.entitlement ?? null;
  useEffect(() => {
    if (!entitlement?.activeUntil) return;
    const remaining = Date.parse(entitlement.activeUntil) - Date.now();
    if (!(remaining > 0)) return;
    const timer = window.setTimeout(retry, Math.min(remaining + 100, 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [entitlement, retry]);

  return { entitlement, loading: Boolean(userId && !current), error: Boolean(current && !entitlement), retry };
}

export function useEntitlement(userId?: string | null): Entitlement | null {
  return useEntitlementState(userId).entitlement;
}
