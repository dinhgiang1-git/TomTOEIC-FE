'use client';

import { httpRequest } from './http-client';

export type SnowDensity = 'gentle' | 'medium' | 'festive';
export type SnowStyle = 'mixed' | 'flakes' | 'dots';

export type SnowConfig = {
  enabled: boolean;
  density: SnowDensity;
  style: SnowStyle;
};

export type SiteEffectsConfig = {
  snow: SnowConfig;
  devToolsGuardEnabled: boolean;
};

export const DEFAULT_SNOW_CONFIG: SnowConfig = {
  enabled: true,
  density: 'gentle',
  style: 'dots',
};

const STORAGE_KEY = 'tomtoeic/site-effects';
const GUARD_STORAGE_KEY = 'tomtoeic/devtools-guard';
export const SITE_EFFECTS_EVENT = 'tomtoeic:site-effects-changed';
export const SITE_GUARD_EVENT = 'tomtoeic:devtools-guard-changed';

export function readCachedSnowConfig(): SnowConfig {
  if (typeof window === 'undefined') return DEFAULT_SNOW_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SNOW_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SnowConfig>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SNOW_CONFIG.enabled,
      density:
        parsed.density === 'gentle' || parsed.density === 'medium' || parsed.density === 'festive'
          ? parsed.density
          : DEFAULT_SNOW_CONFIG.density,
      style:
        parsed.style === 'mixed' || parsed.style === 'flakes' || parsed.style === 'dots'
          ? parsed.style
          : DEFAULT_SNOW_CONFIG.style,
    };
  } catch {
    return DEFAULT_SNOW_CONFIG;
  }
}

export function readCachedDevToolsGuard(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(GUARD_STORAGE_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function cacheAndBroadcastSnowConfig(snow: SnowConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snow));
  } catch {
    // Ignore storage quota errors.
  }
  window.dispatchEvent(new CustomEvent<SnowConfig>(SITE_EFFECTS_EVENT, { detail: snow }));
}

export function cacheAndBroadcastDevToolsGuard(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GUARD_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage quota errors.
  }
  window.dispatchEvent(new CustomEvent<boolean>(SITE_GUARD_EVENT, { detail: enabled }));
}

export async function loadAllSiteEffects(signal?: AbortSignal): Promise<SiteEffectsConfig> {
  const res = await httpRequest<Partial<SiteEffectsConfig>>('/api/public/site-effects', {
    authMode: 'public',
    signal,
    timeoutMs: 8000,
    fallbackError: status => `Không thể tải cấu hình hệ thống (${status}).`,
  });
  const snow = res.snow ?? DEFAULT_SNOW_CONFIG;
  const devToolsGuardEnabled =
    typeof res.devToolsGuardEnabled === 'boolean' ? res.devToolsGuardEnabled : true;
  cacheAndBroadcastSnowConfig(snow);
  cacheAndBroadcastDevToolsGuard(devToolsGuardEnabled);
  return { snow, devToolsGuardEnabled };
}

export async function loadSiteEffects(signal?: AbortSignal): Promise<SnowConfig> {
  const res = await loadAllSiteEffects(signal);
  return res.snow;
}

export async function updateAdminSnowConfig(
  snow: SnowConfig,
  signal?: AbortSignal
): Promise<SnowConfig> {
  const res = await httpRequest<Partial<SiteEffectsConfig>>('/api/admin/site-effects/snow', {
    authMode: 'private',
    method: 'PUT',
    body: snow,
    signal,
    timeoutMs: 10000,
    fallbackError: status => `Không thể lưu cấu hình hiệu ứng (${status}).`,
  });
  const updated = res.snow ?? snow;
  cacheAndBroadcastSnowConfig(updated);
  return updated;
}

export async function updateAdminDevToolsGuard(
  enabled: boolean,
  signal?: AbortSignal
): Promise<boolean> {
  const res = await httpRequest<Partial<SiteEffectsConfig>>(
    '/api/admin/site-effects/devtools-guard',
    {
      authMode: 'private',
      method: 'PUT',
      body: { enabled },
      signal,
      timeoutMs: 10000,
      fallbackError: status => `Không thể lưu cấu hình DevToolsGuard (${status}).`,
    }
  );
  const updated = typeof res.devToolsGuardEnabled === 'boolean' ? res.devToolsGuardEnabled : enabled;
  cacheAndBroadcastDevToolsGuard(updated);
  return updated;
}
