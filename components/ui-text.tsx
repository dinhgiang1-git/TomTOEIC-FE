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

export const SITE_TITLE = 'TomTOEIC — Học Tiếng Anh Cùng Tom & Jerry';

export function formatPageTitle(title: string | undefined): string {
  const clean = title?.trim();
  if (!clean || clean === SITE_TITLE) return SITE_TITLE;
  return clean.includes(SITE_TITLE) ? clean : `${clean} — ${SITE_TITLE}`;
}

export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    document.title = formatPageTitle(title);
    return () => {
      document.title = SITE_TITLE;
    };
  }, [title]);
}
