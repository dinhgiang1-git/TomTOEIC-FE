'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ShieldAlert, RotateCw, LogIn } from 'lucide-react';
import { installPayloadCryptoFetch } from '../lib/payload-crypto';
import { loadAllSiteEffects, SITE_GUARD_EVENT } from '../lib/site-effects';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { Button } from './ui/button';

// Install transparent ECDH + AES-256-GCM API fetch wrapper synchronously on client boot,
// strictly before any provider effects (such as auth.refresh()) execute.
installPayloadCryptoFetch();

const SIDE_DOCK_THRESHOLD_PX = 360;
const BOTTOM_DOCK_THRESHOLD_PX = 280;
const CHROME_HEIGHT_MAX_PX = 180;
const CHROME_WIDTH_MAX_PX = 60;
const DEBUGGER_PAUSE_THRESHOLD_MS = 140;
const CHECK_INTERVAL_MS = 1200;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return true;
  return target.isContentEditable || Boolean(target.closest('[contenteditable="true"]'));
}

function isDevToolsShortcut(event: KeyboardEvent): boolean {
  const key = event.key?.toUpperCase() ?? '';
  if (key === 'F12') return true;
  const ctrlOrMeta = event.ctrlKey || event.metaKey;
  if (ctrlOrMeta && event.shiftKey && (key === 'I' || key === 'J' || key === 'C' || key === 'K')) {
    return true;
  }
  if (
    event.metaKey &&
    event.altKey &&
    (key === 'I' || key === 'J' || key === 'C' || key === 'K' || key === 'U')
  ) {
    return true;
  }
  if (ctrlOrMeta && (key === 'U' || key === 'S')) {
    return true;
  }
  return false;
}

function detectDockedDevTools(): boolean {
  if (typeof window === 'undefined') return false;
  if (!window.matchMedia?.('(pointer: fine)').matches) return false;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
  const scale = window.visualViewport?.scale ?? 1;
  if (Math.abs(scale - 1) > 0.05) return false;
  if (window.outerWidth <= 0 || window.innerWidth <= 0) return false;
  if (window.outerHeight <= 0 || window.innerHeight <= 0) return false;

  const widthDelta = window.outerWidth - window.innerWidth;
  const heightDelta = window.outerHeight - window.innerHeight;
  const ratioW = window.outerWidth / window.innerWidth;
  const ratioH = window.outerHeight / window.innerHeight;

  // Browser page zoom (e.g. 125% / 150%) scales ratioW and ratioH together, so ratioW stays <= ratioH.
  // Docked DevTools expands only one axis, making its ratio significantly exceed the opposite axis.
  const sideDocked =
    widthDelta > SIDE_DOCK_THRESHOLD_PX &&
    heightDelta < CHROME_HEIGHT_MAX_PX &&
    ratioW > ratioH * 1.12;
  const bottomDocked =
    heightDelta > BOTTOM_DOCK_THRESHOLD_PX &&
    widthDelta < CHROME_WIDTH_MAX_PX &&
    ratioH > ratioW * 1.35;
  return sideDocked || bottomDocked;
}

function detectDebuggerPause(): boolean {
  if (typeof performance === 'undefined') return false;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
  try {
    const firstStart = performance.now();
    // No-op (<0.1ms) when DevTools is closed; pauses immediately when DevTools is open.
    new Function('debugger')();
    if (performance.now() - firstStart <= DEBUGGER_PAUSE_THRESHOLD_MS) {
      return false;
    }
    // Confirm once more so a momentary GC/hydration stutter cannot cause a false positive.
    const secondStart = performance.now();
    new Function('debugger')();
    return performance.now() - secondStart > DEBUGGER_PAUSE_THRESHOLD_MS;
  } catch {
    return false;
  }
}

function clearConsoleQuietly(): void {
  try {
    console.clear();
  } catch {
    // Ignore
  }
}

export function DevToolsGuard({ children }: { children: ReactNode }) {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const openLogin = useAuthModal();
  const en = preferences.language === 'en';

  const disabledByEnv = process.env.NEXT_PUBLIC_DEVTOOLS_GUARD === 'false';
  const [guardEnabled, setGuardEnabled] = useState(true);
  const [guardConfigLoaded, setGuardConfigLoaded] = useState(disabledByEnv);

  useEffect(() => {
    if (disabledByEnv) return;
    const controller = new AbortController();
    loadAllSiteEffects(controller.signal)
      .then(cfg => {
        if (!controller.signal.aborted) {
          setGuardEnabled(cfg.devToolsGuardEnabled);
          setGuardConfigLoaded(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setGuardEnabled(true);
          setGuardConfigLoaded(true);
        }
      });

    const onChanged = (event: Event) => {
      const custom = event as CustomEvent<boolean>;
      if (typeof custom.detail === 'boolean') {
        setGuardEnabled(custom.detail);
        setGuardConfigLoaded(true);
      }
    };
    window.addEventListener(SITE_GUARD_EVENT, onChanged);

    return () => {
      controller.abort();
      window.removeEventListener(SITE_GUARD_EVENT, onChanged);
    };
  }, [disabledByEnv]);

  const isOwner = user?.role === 'OWNER';
  const armed = ready && guardConfigLoaded && guardEnabled && !isOwner && !disabledByEnv;

  const [blocked, setBlocked] = useState(false);
  const blockedRef = useRef(false);

  const lock = useCallback(() => {
    clearConsoleQuietly();
    blockedRef.current = true;
    setBlocked(true);
  }, []);

  const recheckNow = useCallback(() => {
    if (!armed) {
      blockedRef.current = false;
      setBlocked(false);
      return;
    }
    const stillOpen = detectDockedDevTools() || detectDebuggerPause();
    if (stillOpen) {
      lock();
    } else {
      blockedRef.current = false;
      setBlocked(false);
    }
  }, [armed, lock]);

  // Immediately disarm whenever the authenticated user is OWNER or guard is disabled.
  useEffect(() => {
    if (!armed && blockedRef.current) {
      blockedRef.current = false;
      setBlocked(false);
    }
  }, [armed]);

  useEffect(() => {
    if (!armed || typeof window === 'undefined') return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (isDevToolsShortcut(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };

    const onContextMenu = (event: MouseEvent) => {
      if (isEditableTarget(event.target)) return;
      event.preventDefault();
    };

    const onResize = () => {
      if (detectDockedDevTools()) {
        lock();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('contextmenu', onContextMenu, true);
    window.addEventListener('resize', onResize, { passive: true });

    const runCheck = () => {
      if (document.visibilityState !== 'visible') return;
      if (blockedRef.current) {
        // Keep console cleared while locked without freezing UI clicks (e.g. Owner sign-in).
        clearConsoleQuietly();
        return;
      }
      if (detectDockedDevTools() || detectDebuggerPause()) {
        lock();
      }
    };

    // Initial check shortly after auth settles.
    const initialTimer = window.setTimeout(runCheck, 120);
    const intervalId = window.setInterval(runCheck, CHECK_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('contextmenu', onContextMenu, true);
      window.removeEventListener('resize', onResize);
    };
  }, [armed, lock]);

  if (armed && blocked) {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="devtools-guard-title"
        className="fixed inset-0 z-[100] grid place-items-center bg-canvas p-6 text-ink"
      >
        <div className="grid w-full max-w-md gap-4 rounded-card border-2 border-edge bg-surface p-6 text-center shadow-[4px_4px_0_var(--nh-shadow-color)]">
          <div className="mx-auto grid size-14 place-items-center rounded-full border-2 border-edge/30 bg-accent/55 text-link">
            <ShieldAlert size={28} aria-hidden="true" />
          </div>
          <h1 id="devtools-guard-title" className="m-0 text-section font-bold">
            {en ? 'Developer Tools Disabled' : 'Không cho phép mở DevTools'}
          </h1>
          <p className="m-0 text-ui text-ink-muted">
            {en
              ? 'To protect TomTOEIC learning content, Developer Tools are blocked. Please close DevTools and try again.'
              : 'Để bảo vệ nội dung học tập trên TomTOEIC, công cụ dành cho nhà phát triển (DevTools) đã bị chặn. Vui lòng đóng DevTools để tiếp tục.'}
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            <Button variant="primary" onClick={recheckNow}>
              <RotateCw size={15} aria-hidden="true" />
              {en ? 'I closed DevTools' : 'Tôi đã đóng DevTools'}
            </Button>
            {!user && (
              <Button variant="secondary" onClick={openLogin}>
                <LogIn size={15} aria-hidden="true" />
                {en ? 'Owner sign in' : 'Đăng nhập Chủ ứng dụng'}
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
