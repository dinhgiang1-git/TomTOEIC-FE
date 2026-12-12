'use client';

import { useEffect } from 'react';
import type { InterfaceKey, InterfaceValues } from '../lib/interface-copy';
import { usePreferences } from './preferences-provider';

type TextProps = { id: InterfaceKey; values?: InterfaceValues };

export function UiText({ id, values }: TextProps) {
  return usePreferences().ui(id, values);
}

export function UiPageTitle({ id, values }: TextProps) {
  const title = usePreferences().ui(id, values);
  usePageTitle(title);
  return null;
}

export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    if (title === undefined) return;
    const trimmed = title.trim();
    document.title = trimmed ? `${trimmed} · TomTOEIC` : 'TomTOEIC';
    return () => {
      document.title = 'TomTOEIC';
    };
  }, [title]);
}
