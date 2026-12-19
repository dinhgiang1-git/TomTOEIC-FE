'use client';

import { Check, Snowflake } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_SNOW_CONFIG,
  loadSiteEffects,
  readCachedSnowConfig,
  updateAdminSnowConfig,
  type SnowConfig,
  type SnowDensity,
  type SnowStyle,
} from '../../lib/site-effects';
import { cx } from '../../lib/ui-variants';

const PREVIEW_POINTS = [
  { x: 7, y: 24, s: 2.2, c: false },
  { x: 14, y: 62, s: 1.6, c: false },
  { x: 21, y: 36, s: 3.0, c: true },
  { x: 29, y: 74, s: 1.8, c: false },
  { x: 36, y: 20, s: 2.0, c: false },
  { x: 43, y: 54, s: 2.8, c: true },
  { x: 51, y: 30, s: 1.5, c: false },
  { x: 58, y: 68, s: 2.4, c: false },
  { x: 65, y: 22, s: 3.1, c: true },
  { x: 73, y: 50, s: 1.7, c: false },
  { x: 80, y: 72, s: 2.2, c: false },
  { x: 87, y: 28, s: 2.8, c: true },
  { x: 93, y: 58, s: 1.6, c: false },
  { x: 11, y: 42, s: 1.4, c: false },
  { x: 25, y: 18, s: 2.0, c: false },
  { x: 47, y: 76, s: 1.8, c: false },
  { x: 69, y: 38, s: 2.4, c: true },
  { x: 84, y: 46, s: 1.5, c: false },
  { x: 33, y: 48, s: 1.5, c: false },
  { x: 61, y: 44, s: 2.0, c: false },
  { x: 95, y: 34, s: 1.8, c: false },
  { x: 18, y: 80, s: 1.5, c: false },
];

export function WinterEffectsCard({ en }: { en: boolean }) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const [config, setConfig] = useState<SnowConfig>(DEFAULT_SNOW_CONFIG);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) setConfig(readCachedSnowConfig());
    });
    loadSiteEffects(controller.signal)
      .then(next => {
        if (!controller.signal.aborted) setConfig(next);
      })
      .catch(() => {
        // Keep cached/default config.
      });
    return () => controller.abort();
  }, []);

  const applyChange = async (next: SnowConfig) => {
    const prev = config;
    setConfig(next);
    setSaving(true);
    setStatus('idle');
    try {
      const saved = await updateAdminSnowConfig(next);
      setConfig(saved);
      setStatus('saved');
    } catch {
      setConfig(prev);
      setStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const densities: { value: SnowDensity; label: string }[] = [
    { value: 'gentle', label: t('Nhẹ nhàng', 'Gentle') },
    { value: 'medium', label: t('Vừa phải', 'Medium') },
    { value: 'festive', label: t('Rộn ràng', 'Festive') },
  ];

  const styles: { value: SnowStyle; label: string }[] = [
    { value: 'dots', label: t('Hạt mịn', 'Fine dots') },
    { value: 'mixed', label: t('Kết hợp', 'Mixed') },
    { value: 'flakes', label: t('Tinh thể', 'Crystals') },
  ];

  const visibleCount =
    config.density === 'gentle' ? 9 : config.density === 'medium' ? 15 : PREVIEW_POINTS.length;

  return (
    <section
      className="grid gap-4 rounded-2xl border border-line bg-surface p-5"
      aria-labelledby="winter-effects-heading"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cx(
              'grid size-9 flex-none place-items-center rounded-xl transition-colors',
              config.enabled
                ? 'bg-sky-500/15 text-sky-400'
                : 'bg-surface-muted text-ink-muted'
            )}
            aria-hidden="true"
          >
            <Snowflake size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="winter-effects-heading"
                className="m-0 font-ui text-[0.98rem] font-bold text-ink"
              >
                {t('Tuyết rơi mùa đông', 'Winter Snowfall')}
              </h2>
              {status === 'saved' && (
                <span className="inline-flex items-center gap-1 text-[0.72rem] font-semibold text-success">
                  <Check size={12} aria-hidden="true" />
                  {t('Đã lưu', 'Saved')}
                </span>
              )}
              {status === 'error' && (
                <span className="text-[0.72rem] font-semibold text-danger">
                  {t('Lỗi lưu', 'Failed')}
                </span>
              )}
            </div>
            <p className="m-0 text-xs text-ink-muted">
              {t(
                'Tuyết rơi nền theo cuộn trang & tuyết phủ mép thẻ trên toàn website.',
                'Scroll-anchored ambient snow & delicate card snow caps site-wide.'
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={config.enabled}
          aria-label={t('Bật hoặc tắt tuyết rơi mùa đông', 'Toggle winter snowfall')}
          disabled={saving}
          onClick={() => applyChange({ ...config, enabled: !config.enabled })}
          className={cx(
            'relative inline-flex h-6 w-11 flex-none cursor-pointer items-center rounded-full p-0.5 transition-colors disabled:opacity-60',
            config.enabled ? 'bg-sky-500' : 'bg-line'
          )}
        >
          <span
            className={cx(
              'inline-block size-5 rounded-full bg-white shadow-sm transition-transform',
              config.enabled ? 'translate-x-5' : 'translate-x-0'
            )}
          />
        </button>
      </div>

      {/* Live Visual Preview */}
      <div
        aria-hidden="true"
        className={cx(
          'relative h-22 overflow-hidden rounded-xl border border-line/70 bg-[radial-gradient(ellipse_at_50%_0%,#2a3552_0%,#1c1e2c_75%)] transition-opacity',
          !config.enabled && 'opacity-45 grayscale'
        )}
      >
        {config.enabled &&
          PREVIEW_POINTS.slice(0, visibleCount).map((pt, idx) => {
            const showCrystal =
              config.style === 'flakes' || (config.style === 'mixed' && pt.c);
            return showCrystal ? (
              <span
                key={idx}
                className="absolute leading-none text-sky-100/85 select-none"
                style={{
                  left: `${pt.x}%`,
                  top: `${pt.y}%`,
                  fontSize: `${Math.round(pt.s * 4.2)}px`,
                }}
              >
                ❄
              </span>
            ) : (
              <span
                key={idx}
                className="absolute rounded-full bg-sky-100 shadow-[0_0_6px_rgba(186,230,253,0.75)]"
                style={{
                  left: `${pt.x}%`,
                  top: `${pt.y}%`,
                  width: `${pt.s * 2}px`,
                  height: `${pt.s * 2}px`,
                  opacity: pt.s > 2.2 ? 0.85 : 0.45,
                }}
              />
            );
          })}
        <svg
          viewBox="0 0 360 16"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-3 w-full"
        >
          <path
            d="M0 11 C36 11 60 5 104 6 C144 7 166 11 208 9 C248 7 282 4 322 7 C342 8.5 352 10.5 360 11 L360 16 L0 16 Z"
            fill="rgba(226, 240, 255, 0.82)"
          />
        </svg>
        <span className="absolute right-2.5 top-2 rounded-full bg-black/35 px-2 py-0.5 text-[0.68rem] font-semibold text-sky-100/90 backdrop-blur-xs">
          {config.enabled ? t('Xem trước', 'Preview') : t('Đã tắt', 'Paused')}
        </span>
      </div>

      {/* Clean Track Segmented Controls (No nested borders) */}
      <div
        className={cx(
          'grid gap-3.5 sm:grid-cols-2 transition-opacity',
          !config.enabled && 'pointer-events-none opacity-45'
        )}
      >
        <div className="grid gap-1.5">
          <span className="text-xs font-semibold text-ink-muted">
            {t('Mật độ', 'Density')}
          </span>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1">
            {densities.map(item => {
              const active = config.density === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={saving || !config.enabled}
                  aria-pressed={active}
                  onClick={() => applyChange({ ...config, density: item.value })}
                  className={cx(
                    'cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold transition-all',
                    active
                      ? 'bg-surface text-ink shadow-xs'
                      : 'bg-transparent text-ink-muted hover:text-ink'
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-1.5">
          <span className="text-xs font-semibold text-ink-muted">
            {t('Kiểu hạt', 'Flake style')}
          </span>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1">
            {styles.map(item => {
              const active = config.style === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={saving || !config.enabled}
                  aria-pressed={active}
                  onClick={() => applyChange({ ...config, style: item.value })}
                  className={cx(
                    'cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold transition-all',
                    active
                      ? 'bg-surface text-ink shadow-xs'
                      : 'bg-transparent text-ink-muted hover:text-ink'
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
