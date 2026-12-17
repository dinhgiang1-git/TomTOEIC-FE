'use client';

import { useEffect, useState } from 'react';
import { auth } from '../lib/auth';
import { subscribeBillingChanged, type DailyPassStatus } from '../lib/billing-api';

export type ContentAccessRule = {
  id: string;
  kind: string;
  slug: string;
  locked: boolean;
  freeAlternative?: string;
};

type Snapshot = { owner: string; items: ContentAccessRule[]; passes?: DailyPassStatus };

export function useContentAccess(userId?: string) {
  const owner = userId ?? '';
  const [data, setData] = useState<Snapshot>();
  const [revision, refresh] = useState(0);
  useEffect(() => subscribeBillingChanged(() => refresh(n => n + 1)), []);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await auth.learning('/api/billing/access', { signal: controller.signal });
        if (!response.ok) return;
        const result = (await response.json()) as {
          items: ContentAccessRule[];
          passes?: DailyPassStatus;
        };
        if (!controller.signal.aborted)
          setData({ owner, items: result.items, passes: result.passes });
      } catch {
        /* The server checks each detail request independently. */
      }
    };
    void load();
    return () => controller.abort();
  }, [owner, revision]);
  const current = data?.owner === owner ? data : undefined;
  const items = current?.items ?? [];
  const locks = new Set(items.filter(i => i.locked).map(i => i.id));
  const byId = new Map(items.map(i => [i.id, i]));
  const bySlug = new Map(items.map(i => [i.slug, i]));
  return {
    locked: (id: string) => locks.has(id),
    ruleFor: (idOrSlug: string) => byId.get(idOrSlug) ?? bySlug.get(idOrSlug),
    items,
    passes: current?.passes,
  };
}
