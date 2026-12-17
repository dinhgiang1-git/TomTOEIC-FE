'use client';
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type HTMLAttributes,
  type MouseEvent,
  type SetStateAction,
} from 'react';
import { usePathname } from 'next/navigation';
import { readReturnedCard, rememberReturnedCard, restoreListState } from '../lib/return-highlight';

// Keep the link at its previous screen position while the surrounding panels load.
function restoreViewport(target: HTMLElement, top: number) {
  const align = () => {
    if (!target.isConnected) return;
    const delta = target.getBoundingClientRect().top - top;
    if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: 'instant' });
  };
  align();
  if (typeof ResizeObserver === 'undefined') return () => {};
  const observer = new ResizeObserver(align);
  observer.observe(document.body);
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'pagehide'];
  const timer = window.setTimeout(stop, 2000);
  function stop() {
    window.clearTimeout(timer);
    observer.disconnect();
    for (const event of events) window.removeEventListener(event, stop);
  }
  for (const event of events) window.addEventListener(event, stop, { passive: true });
  return stop;
}

export function ReturnHighlight({
  scope,
  detailOpen = false,
  restorePosition = false,
  as: Tag = 'div',
  children,
  ...props
}: HTMLAttributes<HTMLElement> & {
  scope: string;
  detailOpen?: boolean;
  restorePosition?: boolean;
  as?: 'div' | 'section' | 'ul' | 'ol';
}) {
  const ref = useRef<HTMLElement | null>(null);
  const pathname = usePathname();
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let frame = 0;
    let restored = false;
    const clear = () =>
      root
        .querySelectorAll('[data-return-card][data-last-viewed]')
        .forEach(node => node.removeAttribute('data-last-viewed'));
    clear();
    if (detailOpen) return;
    const savedPosition = () => (restorePosition ? window.history.state?.returnPosition : null);
    let position = savedPosition();
    let stopTracking = () => {};
    function apply() {
      if (restored || !root) return;
      const id = readReturnedCard(pathname, scope);
      if (!id) return;
      if (
        restorePosition &&
        (position?.scope !== scope || position.id !== id || !Number.isFinite(position.top))
      )
        return;
      const target = [...root.querySelectorAll<HTMLElement>('[data-return-card]')].find(
        node => node.dataset.returnCard === id
      );
      if (!target) return;
      restored = true;
      frame = window.requestAnimationFrame(() => {
        if (!root?.contains(target)) {
          restored = false;
          apply();
          return;
        }
        if (restorePosition) {
          if (root.closest('dialog:not([open]),[inert]')) return;
          stopTracking = restoreViewport(target, position.top);
          return;
        }
        target.dataset.lastViewed = 'true';
        if (root.closest('dialog:not([open]),[inert]')) return;

        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      });
    }
    const restore = () => {
      stopTracking();
      position = savedPosition();
      restored = false;
      clear();
      window.cancelAnimationFrame(frame);
      apply();
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(root, { childList: true, subtree: true });
    window.addEventListener('pageshow', restore);
    window.addEventListener('popstate', restore);
    return () => {
      stopTracking();
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('popstate', restore);
    };
  }, [pathname, scope, detailOpen, restorePosition]);
  function capture(event: MouseEvent<HTMLElement>) {
    props.onClickCapture?.(event);
    if (event.defaultPrevented) return;
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !(event.target instanceof Element)
    )
      return;
    const action = event.target.closest('a[href],button[data-return-open]');
    const card = action?.closest<HTMLElement>('[data-return-card]');
    if (!action || !card || !ref.current?.contains(card) || action.closest('dialog')) return;
    if (
      action instanceof HTMLAnchorElement &&
      (action.target === '_blank' ||
        action.hasAttribute('download') ||
        new URL(action.href).origin !== window.location.origin)
    )
      return;
    const id = card.dataset.returnCard;
    if (!id) return;
    rememberReturnedCard(scope, id);
    if (restorePosition) {
      const returnPosition = { scope, id, top: card.getBoundingClientRect().top };
      window.history.replaceState({ ...window.history.state, returnPosition }, '');
    }
  }
  return (
    <Tag
      {...props}
      ref={(node: HTMLElement | null) => {
        ref.current = node;
      }}
      onClickCapture={capture}
    >
      {children}
    </Tag>
  );
}

// Keep filter/page context so a return can actually find a card on later pages.
export function useRememberedListState<T extends Record<string, string | number>>(
  scope: string,
  initial: T
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState(initial);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const defaults = useRef(initial);
  const ready = loadedScope === scope;
  useEffect(() => {
    try {
      setValue(
        restoreListState(
          defaults.current,
          window.sessionStorage.getItem('tomtoeic:list-view:' + scope)
        )
      );
    } catch {
      setValue(defaults.current);
    }
    setLoadedScope(scope);
  }, [scope]);
  useEffect(() => {
    if (ready) {
      try {
        window.sessionStorage.setItem('tomtoeic:list-view:' + scope, JSON.stringify(value));
      } catch {
        /* Optional session storage. */
      }
    }
  }, [ready, scope, value]);
  return [ready ? value : defaults.current, setValue, ready];
}
