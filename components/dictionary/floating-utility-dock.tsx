'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  dictionaryBlockedRoute,
  dictionaryProtectedSelector,
  dictionarySelectionBlockedRoute,
  extractSelectionContext,
  type SafeDictionarySelection,
} from '../../lib/dictionary-selection';
import { usePreferences } from '../preferences-provider';
import { stopPronunciation } from '../speak-button';
import { SupportChat } from '../support-chat';
import { DictionaryBubble, type DictionaryIntent } from './dictionary-bubble';
import { SelectionLookupPopover } from './selection-lookup-popover';

export function FloatingUtilityDock({ userId }: { userId?: string }) {
  const pathname = usePathname();
  const blocked = dictionaryBlockedRoute(pathname);
  const { preferences } = usePreferences();

  const [active, setActive] = useState<'dictionary' | 'chat' | null>(null);
  const [intent, setIntent] = useState<DictionaryIntent | null>(null);

  const previousFocus = useRef<HTMLElement | null>(null);
  const counter = useRef(0);
  const route = useRef(pathname);

  const close = useCallback(() => {
    setActive(null);
    stopPronunciation();
    const target = previousFocus.current;
    queueMicrotask(() => {
      if (target?.isConnected) target.focus({ preventScroll: true });
    });
  }, []);

  const openFull = useCallback(
    (selection?: SafeDictionarySelection, action: 'lookup' | 'translate' = 'lookup') => {
      if (dictionaryBlockedRoute(window.location.pathname)) return;
      previousFocus.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setIntent(
        selection
          ? { id: ++counter.current, term: selection.term, context: selection.context, action }
          : { id: ++counter.current, term: '', action: 'focus' },
      );
      setActive('dictionary');
    },
    [],
  );

  useEffect(() => {
    if (route.current !== pathname) {
      route.current = pathname;
      setActive(null);
      setIntent(null);
      stopPronunciation();
      previousFocus.current = null;
    }
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        blocked ||
        dictionaryBlockedRoute(window.location.pathname) ||
        event.defaultPrevented ||
        event.isComposing
      ) {
        return;
      }
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'd') {
        if (document.querySelector('dialog[open]') || !document.getElementById('noi-dung')) return;
        event.preventDefault();
        const activeElement = document.activeElement;
        const safe = dictionarySelectionBlockedRoute(pathname)
          ? null
          : activeElement instanceof Element && activeElement.closest(dictionaryProtectedSelector)
            ? null
            : extractSelectionContext(window.getSelection(), document.getElementById('noi-dung'));
        openFull(safe && safe.term.length <= 160 ? safe : undefined);
      } else if (event.key === 'Escape' && active === 'dictionary') {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blocked, pathname, active, openFull, close]);

  return (
    <div data-utility-dock data-dict-ignore>
      <SupportChat
        key={userId ?? 'guest'}
        userId={userId}
        open={!blocked && active === 'chat'}
        onOpenChange={value => {
          setActive(value ? 'chat' : null);
          stopPronunciation();
        }}
        hidden={blocked}
      />
      {!blocked && (
        <>
          <div className="dictionary-floating-host">
            <DictionaryBubble
              key={userId ?? 'guest'}
              open={active === 'dictionary'}
              intent={intent}
              onClose={close}
            />
          </div>
          <SelectionLookupPopover
            mode={preferences.selectionLookup}
            disabled={active !== null || dictionarySelectionBlockedRoute(pathname)}
          />
        </>
      )}
    </div>
  );
}
