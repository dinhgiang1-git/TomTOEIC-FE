'use client';

import { Check, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  loadAllSiteEffects,
  readCachedDevToolsGuard,
  updateAdminDevToolsGuard,
} from '../../lib/site-effects';
import { cx } from '../../lib/ui-variants';

export function DevToolsGuardCard({ en }: { en: boolean }) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const [enabled, setEnabled] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) setEnabled(readCachedDevToolsGuard());
    });
    loadAllSiteEffects(controller.signal)
      .then(cfg => {
        if (!controller.signal.aborted) setEnabled(cfg.devToolsGuardEnabled);
      })
      .catch(() => {
        // Keep cached/default value.
      });
    return () => controller.abort();
  }, []);

  const toggle = async () => {
    const prev = enabled;
    const next = !enabled;
    setEnabled(next);
    setSaving(true);
    setStatus('idle');
    try {
      const saved = await updateAdminDevToolsGuard(next);
      setEnabled(saved);
      setStatus('saved');
    } catch {
      setEnabled(prev);
      setStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const Icon = enabled ? ShieldCheck : ShieldAlert;

  return (
    <section
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface"
      aria-labelledby="devtools-guard-setting-heading"
    >
      {/* Main Toggle Row (matches WinterEffectsCard header height) */}
      <div className="flex items-center justify-between gap-4 border-b border-line/70 p-5">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cx(
              'grid size-9 flex-none place-items-center rounded-xl transition-colors',
              enabled
                ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400'
                : 'bg-amber-500/15 text-amber-500 dark:text-amber-400'
            )}
            aria-hidden="true"
          >
            <Icon size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id="devtools-guard-setting-heading"
                className="m-0 font-ui text-[0.98rem] font-bold text-ink"
              >
                {t('Chặn DevTools', 'DevTools Guard')}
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
              {t('Tạm tắt khi kiểm thử UI hoặc mở DevTools.', 'Pause during UI or DevTools testing.')}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={t('Bật hoặc tắt DevToolsGuard', 'Toggle DevToolsGuard')}
          disabled={saving}
          onClick={toggle}
          className={cx(
            'relative inline-flex h-6 w-11 flex-none cursor-pointer items-center rounded-full p-0.5 transition-colors disabled:opacity-60',
            enabled ? 'bg-emerald-500' : 'bg-line'
          )}
        >
          <span
            className={cx(
              'inline-block size-5 rounded-full bg-white shadow-sm transition-transform',
              enabled ? 'translate-x-5' : 'translate-x-0'
            )}
          />
        </button>
      </div>

      {/* Balanced Key-Value Status Rows */}
      <dl className="m-0 flex flex-1 flex-col justify-center divide-y divide-line/50 px-5 py-1 text-xs">
        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="text-ink-muted">{t('Học viên & khách', 'Learners & guests')}</dt>
          <dd className="m-0 inline-flex items-center gap-1.5 font-semibold text-ink">
            <span
              className={cx(
                'size-2 rounded-full',
                enabled ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-amber-500 dark:bg-amber-400'
              )}
            />
            {enabled
              ? t('Đang bảo vệ', 'Protected')
              : t('Đang mở (kiểm thử)', 'Open (testing)')}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="text-ink-muted">{t('Chủ ứng dụng (OWNER)', 'Owner accounts')}</dt>
          <dd className="m-0 font-semibold text-ink-muted">
            {t('Luôn miễn chặn', 'Always exempt')}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 py-2.5">
          <dt className="text-ink-muted">{t('Phím tắt & chuột phải', 'Shortcuts & context menu')}</dt>
          <dd className="m-0 font-semibold text-ink-muted">
            {enabled ? t('Đã khóa ngoài ô nhập', 'Locked outside inputs') : t('Cho phép toàn trang', 'Allowed')}
          </dd>
        </div>
      </dl>

      {/* Subtle Grounded Footer */}
      <div className="border-t border-line/70 bg-surface-muted/45 px-5 py-2.5 text-[0.74rem] text-ink-muted">
        {enabled
          ? t(
              'Mọi thay đổi đồng bộ tức thì cho tất cả phiên đang mở.',
              'Changes sync immediately across all active sessions.'
            )
          : t(
              'Nhớ bật lại sau khi hoàn tất kiểm thử giao diện.',
              'Remember to turn protection back on after testing.'
            )}
      </div>
    </section>
  );
}
