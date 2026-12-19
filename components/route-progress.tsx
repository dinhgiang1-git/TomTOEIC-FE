'use client';

import { Loader2 } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { usePreferences } from './preferences-provider';

function normalizePath(pathname: string): string {
  if (!pathname) return '/';
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export function RouteProgress() {
  const pathname = usePathname();
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';

  const [state, setState] = useState<'idle' | 'loading' | 'finishing'>('idle');
  const [progress, setProgress] = useState(0);
  const [showOverlay, setShowOverlay] = useState(false);

  const activePathRef = useRef(normalizePath(pathname));
  const trickleRef = useRef<number | null>(null);
  const overlayTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (trickleRef.current !== null) {
      window.clearInterval(trickleRef.current);
      trickleRef.current = null;
    }
    if (overlayTimerRef.current !== null) {
      window.clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  };

  useEffect(() => {
    const start = () => {
      clearTimers();
      setState('loading');
      setShowOverlay(false);
      setProgress(18);

      trickleRef.current = window.setInterval(() => {
        setProgress(prev => {
          if (prev >= 84) return prev;
          const step = prev < 45 ? 11 : prev < 70 ? 5 : 2;
          return Math.min(84, prev + step);
        });
      }, 180);

      // Only show the centered loading pill if navigation actually waits (> 320ms)
      overlayTimerRef.current = window.setTimeout(() => {
        setShowOverlay(true);
      }, 320);

      // Safety fallback in case navigation is cancelled or blocked
      safetyTimerRef.current = window.setTimeout(() => {
        clearTimers();
        setShowOverlay(false);
        setState('idle');
        setProgress(0);
      }, 8000);
    };

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (nextUrl.origin !== window.location.origin) return;

      const nextPath = normalizePath(nextUrl.pathname);
      if (nextPath === activePathRef.current) return;

      start();
    };

    const onPopState = () => {
      const nextPath = normalizePath(window.location.pathname);
      if (nextPath !== activePathRef.current) start();
    };

    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPopState);
      clearTimers();
    };
  }, []);

  useEffect(() => {
    const nextPath = normalizePath(pathname);
    if (nextPath === activePathRef.current) return;
    activePathRef.current = nextPath;

    clearTimers();
    Promise.resolve().then(() => {
      setShowOverlay(false);
      setProgress(100);
      setState('finishing');
    });

    finishTimerRef.current = window.setTimeout(() => {
      setState('idle');
      setProgress(0);
    }, 240);
  }, [pathname]);

  if (state === 'idle' && !showOverlay) return null;

  return (
    <>
      {state !== 'idle' && (
        <div
          aria-hidden="true"
          className="route-progress-track pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] overflow-hidden"
          data-state={state}
        >
          <div
            className="route-progress-bar h-full"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {showOverlay && (
        <div
          role="status"
          aria-live="polite"
          className="route-loading-overlay pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-paper/45 backdrop-blur-[2px]"
        >
          <div className="inline-flex items-center gap-2.5 rounded-full border border-edge bg-surface/95 px-4 py-2 text-sm font-semibold text-ink shadow-card">
            <Loader2 size={16} className="animate-spin text-link" aria-hidden="true" />
            <span>{en ? 'Loading…' : 'Đang tải trang…'}</span>
          </div>
        </div>
      )}
    </>
  );
}
