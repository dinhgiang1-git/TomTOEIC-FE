'use client';

import { PremiumPromptProvider } from './premium-prompt';
import { ChevronDown, LogIn, X } from 'lucide-react';
import {
  TomExamIcon,
  TomGrammarIcon,
  TomHomeIcon,
  TomLeaderboardIcon,
  TomListeningIcon,
  TomMenuIcon,
  TomNotebookIcon,
  TomPhoneticsIcon,
  TomRoadmapIcon,
  TomSetsIcon,
  TomSettingsIcon,
  TomSpeakingIcon,
  TomUpgradeIcon,
  TomVocabIcon,
  TomWorkIcon,
  TomWritingIcon,
} from './ui/tom-icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../lib/ui-variants';
import { usePointsRank } from './use-points-rank';
import { useEntitlement } from './use-entitlement';
import { AccountMenu } from './account-menu';
import { BrandLink } from './brand-link';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { useSettingsModal } from './settings-modal';
import { FloatingUtilityDock } from './dictionary/floating-utility-dock';
import { WinterSnow } from './winter-snow';
import { RouteProgress } from './route-progress';
import { Button } from './ui/button';
import { IconButton } from './ui/icon-button';

const navItems = [
  { href: '/', label: 'Trang chủ', icon: TomHomeIcon },
  { href: '/lo-trinh/', label: 'Lộ trình học', icon: TomRoadmapIcon },
  { href: '/so-tay-tu-vung/', label: 'Sổ tay từ vựng', icon: TomVocabIcon },
  { href: '/ngu-phap/', label: 'Ngữ pháp', icon: TomGrammarIcon },
  { href: '/luyen-nghe/', label: 'Shadowing & Dictation', icon: TomListeningIcon },
  { href: '/thi-thu/', label: 'Thi thử', icon: TomExamIcon },
  { href: '/luyen-viet/', label: 'Luyện viết', icon: TomWritingIcon },
  { href: '/luyen-noi/', label: 'Luyện nói', icon: TomSpeakingIcon },
  { href: '/tomwork/', label: 'TomWork', icon: TomWorkIcon },
  { href: '/bang-xep-hang/', label: 'Bảng xếp hạng', icon: TomLeaderboardIcon },
  { href: '/nang-cap/', label: 'Hội viên', icon: TomUpgradeIcon },
  { href: '/cai-dat/', label: 'Cài đặt', icon: TomSettingsIcon },
];

export function AppShell({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const pathname = usePathname();
  const currentHref = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const { user, storageError } = useProgress();
  const rank = usePointsRank(user?.id);
  const entitlement = useEntitlement(user?.role === 'USER' ? user.id : null);
  const showLogin = useAuthModal();
  const showSettings = useSettingsModal();
  const { t, ui, preferences } = usePreferences();
  const navLabels: Record<string, string> = {
    '/': t.home,
    '/lo-trinh/': t.roadmap,
    '/so-tay-tu-vung/': t.notebook,
    '/ngu-phap/': t.grammar,
    '/luyen-nghe/': t.listening,
    '/thi-thu/': preferences.language === 'en' ? 'Practice tests' : 'Thi thử',
    '/luyen-viet/': preferences.language === 'en' ? 'Writing practice' : 'Luyện viết',
    '/luyen-noi/': preferences.language === 'en' ? 'Speaking coach' : 'Luyện nói',
    '/tomwork/': preferences.language === 'en' ? 'TomWork' : 'TomWork',
    '/nang-cap/': preferences.language === 'en' ? 'Membership' : 'Hội viên',
    '/bang-xep-hang/': preferences.language === 'en' ? 'Leaderboard' : 'Bảng xếp hạng',
  };
  const [notebookOpen, setNotebookOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerClosing, setDrawerClosing] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const closeTimer = useRef<number | null>(null);
  const main = useRef<HTMLElement>(null);
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  function closeDrawer(immediate = false) {
    const dialog = drawer.current;
    if (!dialog?.open) return;
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    const reduced =
      immediate ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced) {
      setDrawerClosing(false);
      dialog.close();
      return;
    }
    setDrawerClosing(true);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      dialog.close();
      setDrawerClosing(false);
    }, 200);
  }

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => {
      if (desktop.matches) closeDrawer(true);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      if (closeTimer.current !== null) {
        window.clearTimeout(closeTimer.current);
      }
    };
  }, []);

  function showDrawer() {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setDrawerClosing(false);
    if (!drawer.current?.open) drawer.current?.showModal();
    setDrawerOpen(true);
  }

  function isActive(href: string) {
    if (href === '/') return pathname === '/';
    if (href === '/so-tay-tu-vung/') return currentHref === '/so-tay-tu-vung/';
    if (href === '/so-tay-tu-vung/bo-tu/')
      return currentHref === '/so-tay-tu-vung/bo-tu/' || pathname.startsWith('/tu-vung');
    return (
      pathname.startsWith(href) ||
      pathname === href.slice(0, -1) ||
      (href === '/lo-trinh/' && pathname.startsWith('/bai-hoc/'))
    );
  }

  const subNavLinkClass =
    'tom-nav-item shell-subnav flex min-h-[var(--subnav-h)] items-center gap-2 rounded-control border-2 border-transparent px-2.5 py-1 text-[0.84375rem] leading-[1.35] no-underline transition-colors duration-150 hover:bg-surface-muted aria-[current]:border-edge aria-[current]:bg-action aria-[current]:font-bold aria-[current]:text-action-ink aria-[current]:shadow-card';

  const navLinkClass =
    'tom-nav-item shell-nav-item flex min-h-[var(--nav-h)] items-center gap-2.5 rounded-control border-2 border-transparent px-2.5 py-1 text-ui leading-[1.35] no-underline transition-colors duration-150 hover:bg-surface-muted aria-[current]:border-edge aria-[current]:bg-action aria-[current]:font-bold aria-[current]:text-action-ink aria-[current]:shadow-card';

  function nav(inDrawer = false) {
    const closeMenu = inDrawer ? () => closeDrawer() : undefined;
    return (
      <nav className="shell-nav flex flex-1 flex-col gap-1 px-2.5 py-2" aria-label={ui('mainNav')}>
        {navItems.map(({ href, label, icon: Icon }) =>
          href === '/cai-dat/' ? (
            <button
              key={href}
              type="button"
              className={`${navLinkClass} mt-auto w-full text-left font-inherit text-ink-muted`}
              aria-haspopup="dialog"
              onClick={() => {
                closeMenu?.();
                showSettings();
              }}
            >
              <Icon size={18} aria-hidden="true" className="flex-none" />
              <span>{t.settings}</span>
            </button>
          ) : href === '/so-tay-tu-vung/' ? (
            <div key={href} className="grid">
              <button
                type="button"
                aria-expanded={notebookOpen}
                onClick={() => setNotebookOpen(current => !current)}
                className={cx(
                  navLinkClass,
                  'w-full justify-between text-left font-inherit transition-[background-color,border-color,color,box-shadow] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                  (pathname.startsWith('/so-tay-tu-vung') || pathname.startsWith('/tu-vung')) &&
                    !notebookOpen &&
                    'border-edge bg-action font-bold text-action-ink shadow-card'
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon size={18} aria-hidden="true" className="flex-none" />
                  <span className="truncate">{navLabels[href] ?? label}</span>
                </span>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={cx(
                    'flex-none transition-transform duration-280 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    notebookOpen && 'rotate-180'
                  )}
                />
              </button>
              <div
                inert={!notebookOpen || undefined}
                aria-hidden={!notebookOpen}
                className={cx(
                  'grid transition-[grid-template-rows,opacity,margin-top] duration-280 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                  notebookOpen
                    ? 'mt-1 grid-rows-[1fr] opacity-100'
                    : 'mt-0 grid-rows-[0fr] opacity-0 pointer-events-none'
                )}
              >
                <div className="overflow-hidden">
                  <div
                    className={cx(
                      'ml-3 grid gap-0.5 border-l border-line pl-2 pb-0.5 transition-transform duration-280 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                      notebookOpen ? 'translate-y-0' : '-translate-y-1.5'
                    )}
                  >
                    <Link
                      href="/so-tay-tu-vung/bo-tu/"
                      tabIndex={notebookOpen ? undefined : -1}
                      className={subNavLinkClass}
                      aria-current={isActive('/so-tay-tu-vung/bo-tu/') ? 'page' : undefined}
                      onClick={closeMenu}
                    >
                      <TomSetsIcon size={15.5} aria-hidden="true" className="flex-none" />
                      <span>{t.wordSets}</span>
                    </Link>
                    <Link
                      href="/so-tay-tu-vung/"
                      tabIndex={notebookOpen ? undefined : -1}
                      className={subNavLinkClass}
                      aria-current={isActive('/so-tay-tu-vung/') ? 'page' : undefined}
                      onClick={closeMenu}
                    >
                      <TomNotebookIcon size={15.5} aria-hidden="true" className="flex-none" />
                      <span>{t.personalNotebook}</span>
                    </Link>
                    <Link
                      href="/so-tay-tu-vung/bang-phat-am/"
                      tabIndex={notebookOpen ? undefined : -1}
                      className={subNavLinkClass}
                      aria-current={isActive('/so-tay-tu-vung/bang-phat-am/') ? 'page' : undefined}
                      onClick={closeMenu}
                    >
                      <TomPhoneticsIcon size={15.5} aria-hidden="true" className="flex-none" />
                      <span>
                        {preferences.language === 'en' ? 'Pronunciation chart' : 'Bảng phát âm'}
                      </span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <Link
              key={href}
              href={href}
              className={
                href === '/nang-cap/'
                  ? 'tom-nav-item shell-nav-item nav-upgrade flex min-h-[var(--nav-h)] items-center gap-2.5 rounded-control border-2 px-2.5 py-1 text-ui leading-[1.35] no-underline'
                  : navLinkClass
              }
              aria-current={
                isActive(href)
                  ? pathname.startsWith('/bai-hoc/')
                    ? 'location'
                    : 'page'
                  : undefined
              }
              onClick={closeMenu}
            >
              <Icon size={18} aria-hidden="true" className="flex-none" />
              <span className={href === '/nang-cap/' ? 'nav-upgrade-label' : undefined}>
                {navLabels[href] ?? label}
              </span>
            </Link>
          )
        )}
        {user ? (
          <AccountMenu user={user} rank={rank} entitlement={entitlement} onNavigate={closeMenu} />
        ) : (
          <Button
            variant="dark"
            size="lg"
            className="w-full flex-none"
            onClick={() => {
              closeMenu?.();
              showLogin();
            }}
          >
            <LogIn size={20} aria-hidden="true" />
            {t.login}
          </Button>
        )}
      </nav>
    );
  }

  return (
    <>
      <RouteProgress />
      <a className="skip-link" href="#noi-dung">
        {ui('skipContent')}
      </a>
      <header className="sticky top-0 z-3 hidden min-h-[var(--topbar-height)] items-center gap-[0.65rem] border-b-2 border-edge bg-surface px-[clamp(0.75rem,2vw,1.5rem)] py-[0.55rem] max-md:flex max-[540px]:gap-[0.45rem]">
        <IconButton
          variant="ghost"
          className="border-0 [--control-icon:26px] [&>svg]:text-ink"
          aria-label={ui('openNav')}
          aria-controls="mobile-navigation"
          aria-expanded={drawerOpen}
          onClick={showDrawer}
        >
          <TomMenuIcon size={26} aria-hidden="true" />
        </IconButton>
        <BrandLink />
      </header>
      <div className="flex min-h-[calc(100dvh-var(--topbar-height))]">
        <aside className="notebook-scroll sticky top-0 z-[2] flex h-dvh w-[var(--app-sidebar-width)] flex-none flex-col self-start overflow-y-auto border-r border-edge/60 bg-surface max-md:hidden">
          <div className="shell-brand flex min-h-[52px] items-center px-3.5 py-2">
            <BrandLink />
          </div>
          {nav()}
        </aside>
        <dialog
          ref={drawer}
          id="mobile-navigation"
          aria-labelledby="drawer-title"
          data-closing={drawerClosing ? 'true' : undefined}
          onCancel={event => {
            event.preventDefault();
            closeDrawer();
          }}
          onClose={() => {
            setDrawerOpen(false);
            setDrawerClosing(false);
          }}
          onClick={event => {
            if (event.target === event.currentTarget) closeDrawer();
          }}
          className="mobile-nav-drawer notebook-scroll inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(18rem,calc(100vw-1rem))] max-w-none overflow-y-auto border-0 border-r border-edge/60 bg-surface p-0 text-ink shadow-2xl backdrop:bg-[hsl(var(--foreground)/.38)] dark:backdrop:bg-[#000a]"
        >
          <div className="flex min-h-full flex-col">
            <header className="flex min-h-[52px] items-center justify-between gap-2 border-b border-edge/60 px-3.5 py-2">
              <div className="min-w-0">
                <BrandLink compact />
                <span id="drawer-title" className="sr-only">
                  {ui('navMenu')}
                </span>
              </div>
              <IconButton
                variant="ghost"
                className="size-9 rounded-lg border-0 text-ink-muted shadow-none hover:bg-surface-muted hover:text-ink"
                aria-label={ui('closeNav')}
                onClick={() => closeDrawer()}
              >
                <X size={18} aria-hidden="true" />
              </IconButton>
            </header>
            {nav(true)}
          </div>
        </dialog>
        <main
          id="noi-dung"
          ref={main}
          onVolumeChangeCapture={event => {
            const player = event.target;
            if (player instanceof HTMLAudioElement && player.controls) {
              player.dataset.volume =
                player.muted || player.volume === 0
                  ? 'muted'
                  : player.volume < 0.5
                    ? 'low'
                    : 'full';
            }
          }}
          tabIndex={-1}
          className="main-surface bg-notebook-dots relative isolate flex min-w-0 flex-1 flex-col p-[var(--app-main-inset)]"
        >
          <WinterSnow />
          {storageError && (
            <p
              className="mb-4 rounded-control border border-danger bg-danger/10 px-[0.85rem] py-[0.7rem] text-danger"
              role="status"
            >
              {ui('localProgressError')}
            </p>
          )}
          <PremiumPromptProvider en={preferences.language === 'en'}>
            <div key={pathname} className="page-transition-enter flex min-w-0 flex-1 flex-col">
              {children}
            </div>
          </PremiumPromptProvider>
          {(pathname === '/' ||
            pathname.startsWith('/tai-khoan') ||
            pathname.startsWith('/so-tay-tu-vung') ||
            pathname.startsWith('/ngu-phap') ||
            pathname.startsWith('/luyen-nghe') ||
            pathname.startsWith('/lo-trinh') ||
            pathname.startsWith('/kiem-tra-dau-vao') ||
            pathname.startsWith('/thi-thu') ||
            pathname.startsWith('/luyen-viet') ||
            pathname.startsWith('/luyen-noi') ||
            pathname.startsWith('/tomwork') ||
            pathname.startsWith('/bang-xep-hang') ||
            pathname.startsWith('/nang-cap') ||
            pathname === '/tu-vung' ||
            pathname.startsWith('/tu-vung/')) &&
            footer}
        </main>
      </div>
      <FloatingUtilityDock key={user?.id ?? 'guest'} userId={user?.id} />
    </>
  );
}
