'use client';

import { useEffect, useState } from 'react';
import { loadBillingMe, subscribeBillingChanged, type Entitlement } from '../lib/billing-api';

export function useEntitlement(userId?: string | null): Entitlement | null {
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => subscribeBillingChanged(() => setVersion(v => v + 1)), []);

  useEffect(() => {
    if (!userId) {
      setEntitlement(null);
      return;
    }
    const controller = new AbortController();
    loadBillingMe(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setEntitlement(data.entitlement);
      })
      .catch(() => {
        // Keep last known value or null silently in sidebar chrome
      });
    return () => controller.abort();
  }, [userId, version]);

  return entitlement;
}
