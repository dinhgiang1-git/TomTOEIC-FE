'use client';

import type { InterfaceKey, InterfaceValues } from '../lib/interface-copy';
import { usePreferences } from './preferences-provider';

type TextProps = { id: InterfaceKey; values?: InterfaceValues };

export function UiText({ id, values }: TextProps) {
  return usePreferences().ui(id, values);
}

export function UiPageTitle({ id: _id, values: _values }: TextProps) {
  return null;
}

export function usePageTitle(_title: string | undefined) {}
