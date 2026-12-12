'use client';
import { useEffect, useRef, useState, type Dispatch, type HTMLAttributes, type MouseEvent, type SetStateAction } from 'react';
import { usePathname } from 'next/navigation';
import { readReturnedCard, rememberReturnedCard, restoreListState } from '../lib/return-highlight';

export function ReturnHighlight({ scope, detailOpen = false, as: Tag = 'div', children, ...props }: HTMLAttributes<HTMLElement> & {
  scope: string; detailOpen?: boolean; as?: 'div' | 'section' | 'ul' | 'ol';
}) {
  const ref = useRef<HTMLElement | null>(null); const pathname = usePathname();
  useEffect(() => {
    const root = ref.current; if (!root) return;
    let frame = 0; let restored = false;
    const clear = () => root.querySelectorAll('[data-return-card][data-last-viewed]').forEach(node => node.removeAttribute('data-last-viewed'));
    clear();
    if (detailOpen) return;
    function apply() {
      if (restored || !root) return;
      const id = readReturnedCard(pathname, scope); if (!id) return;
      const target = [...root.querySelectorAll<HTMLElement>('[data-return-card]')].find(node => node.dataset.returnCard === id);
      if (!target) return;
      restored = true;
      frame = window.requestAnimationFrame(() => {
        if (!root?.contains(target)) { restored = false; apply(); return; }
        target.dataset.lastViewed = 'true';
        if (root.closest('dialog:not([open]),[inert]')) return;
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      });
    }
    const restore = () => { restored = false; clear(); window.cancelAnimationFrame(frame); apply(); };
    apply();
    const observer = new MutationObserver(apply); observer.observe(root, { childList: true, subtree: true });
    window.addEventListener('pageshow', restore); window.addEventListener('popstate', restore);
    return () => { observer.disconnect(); window.cancelAnimationFrame(frame); window.removeEventListener('pageshow', restore); window.removeEventListener('popstate', restore); };
  }, [pathname, scope, detailOpen]);
  function capture(event: MouseEvent<HTMLElement>) {
    props.onClickCapture?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
    const action = event.target.closest('a[href],button[data-return-open]');
    const card = action?.closest<HTMLElement>('[data-return-card]');
    if (!action || !card || !ref.current?.contains(card) || action.closest('dialog')) return;
    if (action instanceof HTMLAnchorElement && (action.target === '_blank' || action.hasAttribute('download') || new URL(action.href).origin !== window.location.origin)) return;
    if (card.dataset.returnCard) rememberReturnedCard(scope, card.dataset.returnCard);
  }
  return <Tag {...props} ref={(node: HTMLElement | null) => { ref.current = node; }} onClickCapture={capture}>{children}</Tag>;
}

// Keep filter/page context so a return can actually find a card on later pages.
export function useRememberedListState<T extends Record<string, string | number>>(scope: string, initial: T): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [value, setValue] = useState(initial); const [loadedScope, setLoadedScope] = useState<string | null>(null); const defaults = useRef(initial);
  const ready = loadedScope === scope;
  useEffect(() => {
    try { setValue(restoreListState(defaults.current, window.sessionStorage.getItem('tomtoeic:list-view:' + scope))); } catch { setValue(defaults.current); }
    setLoadedScope(scope);
  }, [scope]);
  useEffect(() => { if (ready) { try { window.sessionStorage.setItem('tomtoeic:list-view:' + scope, JSON.stringify(value)); } catch { /* Optional session storage. */ } } }, [ready, scope, value]);
  return [ready ? value : defaults.current, setValue, ready];
}
