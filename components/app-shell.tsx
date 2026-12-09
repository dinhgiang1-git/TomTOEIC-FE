'use client';

import { AudioLines, BookMarked, BookOpen, BookOpenText, ChevronDown, ClipboardList, Compass, Construction, Crown, Headphones, Layers, LogIn, Menu, Mic, NotebookPen, RotateCcw, Settings, Swords, Trophy, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../lib/ui-variants';
import { AccountMenu } from './account-menu';
import { BrandLink } from './brand-link';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { useSettingsModal } from './settings-modal';
import { useDueReviewCount } from './study/use-due-review-count';
import { SupportChat } from './support-chat';
import { Button } from './ui/button';
import { IconButton } from './ui/icon-button';
import { PageContainer } from './ui/page-container';
import { usePageTitle } from './ui-text';

const navItems = [
  { href: '/', label: 'Trang chủ', icon: Compass },
  { href: '/lo-trinh/', label: 'Lộ trình học', icon: BookOpen, inDevelopment: false },
  { href: '/so-tay-tu-vung/', label: 'Sổ tay từ vựng', icon: NotebookPen },
  { href: '/ngu-phap/', label: 'Ngữ pháp', icon: BookOpenText },
  { href: '/luyen-nghe/', label: 'Shadowing & Dictation', icon: Headphones },
  { href: '/on-tap/', label: 'Ôn tập', icon: RotateCcw },
  { href: '/thi-thu/', label: 'Thi thử', icon: ClipboardList },
  { href: '/luyen-viet/', label: 'Luyện viết', icon: NotebookPen },
  { href: '/luyen-noi/', label: 'Luyện nói', icon: Mic },
  { href: '/dau-truong/', label: 'Đấu trường', icon: Swords },
  { href: '/bang-xep-hang/', label: 'Bảng xếp hạng', icon: Trophy },
  { href: '/nang-cap/', label: 'Nâng cấp', icon: Crown },
  { href: '/cai-dat/', label: 'Cài đặt', icon: Settings },
];

export function AppShell({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const pathname = usePathname();
  const currentHref = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const developmentPage = navItems.find(item => item.inDevelopment && item.href === currentHref);
  const { user, storageError } = useProgress();
  const dueReviews = useDueReviewCount(user?.id);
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
    '/dau-truong/': preferences.language === 'en' ? 'Growth arena' : 'Đấu trường',
    '/on-tap/': preferences.language === 'en' ? 'Review' : 'Ôn tập',
    '/nang-cap/': preferences.language === 'en' ? 'Upgrade' : 'Nâng cấp',
    '/bang-xep-hang/': preferences.language === 'en' ? 'Leaderboard' : 'Bảng xếp hạng',
  };
  const developmentTitle = developmentPage ? navLabels[developmentPage.href] : undefined;
  usePageTitle(developmentTitle);
  const [notebookOpen, setNotebookOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  function showDrawer() {
    drawer.current?.showModal();
    setDrawerOpen(true);
  }

  function isActive(href: string) {
    if (href === '/') return pathname === '/';
    if (href === '/so-tay-tu-vung/') return currentHref === '/so-tay-tu-vung/';
    if (href === '/so-tay-tu-vung/bo-tu/') return currentHref === '/so-tay-tu-vung/bo-tu/' || pathname.startsWith('/tu-vung');
    return pathname.startsWith(href) || pathname === href.slice(0, -1) || (href === '/lo-trinh/' && pathname.startsWith('/bai-hoc/'));
  }

  const subNavLinkClass =
    'flex min-h-9 items-center gap-2.5 rounded-control border-2 border-transparent px-[0.65rem] py-[0.36rem] text-ui no-underline hover:border-line hover:bg-surface-muted aria-[current]:border-edge aria-[current]:bg-action aria-[current]:font-bold aria-[current]:text-action-ink aria-[current]:shadow-card';

  const navLinkClass =
    'flex min-h-11 items-center gap-3 rounded-control border-2 border-transparent px-[0.65rem] py-[0.48rem] no-underline hover:border-line hover:bg-surface-muted aria-[current]:border-edge aria-[current]:bg-action aria-[current]:font-bold aria-[current]:text-action-ink aria-[current]:shadow-card';

  function nav(inDrawer = false) {
    const closeMenu = inDrawer ? () => drawer.current?.close() : undefined;
    return (
      <nav className="flex flex-1 flex-col gap-[0.45rem] px-[0.7rem] py-[0.8rem]" aria-label={ui('mainNav')}>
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
              <Icon size={20} aria-hidden="true" className="flex-none" />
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
                  (pathname.startsWith('/so-tay-tu-vung') || pathname.startsWith('/tu-vung')) && !notebookOpen && 'border-edge bg-action font-bold text-action-ink shadow-card',
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon size={20} aria-hidden="true" className="flex-none" />
                  <span className="truncate">{navLabels[href] ?? label}</span>
                </span>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={cx(
                    'flex-none transition-transform duration-280 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    notebookOpen && 'rotate-180',
                  )}
                />
              </button>
              <div
                inert={!notebookOpen || undefined}
                aria-hidden={!notebookOpen}
                className={cx(
                  'grid transition-[grid-template-rows,opacity,margin-top] duration-280 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                  notebookOpen ? 'mt-1 grid-rows-[1fr] opacity-100' : 'mt-0 grid-rows-[0fr] opacity-0 pointer-events-none',
                )}
              >
                <div className="overflow-hidden">
                  <div
                    className={cx(
                      'ml-4 grid gap-1 border-l-2 border-line pl-2.5 pb-0.5 transition-transform duration-280 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                      notebookOpen ? 'translate-y-0' : '-translate-y-1.5',
                    )}
                  >
                    <Link
                      href="/so-tay-tu-vung/bo-tu/"
                      tabIndex={notebookOpen ? undefined : -1}
                      className={subNavLinkClass}
                      aria-current={isActive('/so-tay-tu-vung/bo-tu/') ? 'page' : undefined}
                      onClick={closeMenu}
                    >
                      <Layers size={17} aria-hidden="true" className="flex-none" />
                      <span>{t.wordSets}</span>
                    </Link>
                    <Link
                      href="/so-tay-tu-vung/"
                      tabIndex={notebookOpen ? undefined : -1}
                      className={subNavLinkClass}
                      aria-current={isActive('/so-tay-tu-vung/') ? 'page' : undefined}
                      onClick={closeMenu}
                    >
                      <BookMarked size={17} aria-hidden="true" className="flex-none" />
                      <span>{t.personalNotebook}</span>
                    </Link>
                    <Link href="/so-tay-tu-vung/bang-phat-am/" tabIndex={notebookOpen ? undefined : -1} className={subNavLinkClass} aria-current={isActive('/so-tay-tu-vung/bang-phat-am/') ? 'page' : undefined} onClick={closeMenu}>
                      <AudioLines size={17} aria-hidden="true" className="flex-none" />
                      <span>{preferences.language === 'en' ? 'Pronunciation chart' : 'Bảng phát âm'}</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <Link
              key={href}
              href={href}
              className={navLinkClass}
              aria-current={isActive(href) ? (pathname.startsWith('/bai-hoc/') ? 'location' : 'page') : undefined}
              onClick={closeMenu}
            >
              <Icon size={20} aria-hidden="true" className="flex-none" />
              <span>{navLabels[href] ?? label}</span>
              {href === '/on-tap/' && dueReviews !== undefined && dueReviews > 0 && <span className="ml-auto min-w-6 rounded-control bg-accent px-1.5 py-0.5 text-center text-caption font-semibold text-accent-ink" aria-label={preferences.language === 'en' ? `${dueReviews} words due` : `${dueReviews} từ đến hạn`}>{dueReviews > 99 ? '99+' : dueReviews}</span>}
            </Link>
          ),
        )}
        {user ? (
          <AccountMenu user={user} onNavigate={closeMenu} />
        ) : (
          <Button
            variant="dark"
            className="min-h-12 w-full flex-none"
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
      <a className="skip-link" href="#noi-dung">
        {ui('skipContent')}
      </a>
      <header className="sticky top-0 z-3 hidden min-h-[var(--topbar-height)] items-center gap-[0.65rem] border-b-2 border-edge bg-surface px-[clamp(0.75rem,2vw,1.5rem)] py-[0.55rem] max-md:flex max-[540px]:gap-[0.45rem]">
        <IconButton
          variant="secondary"
          aria-label={ui('openNav')}
          aria-controls="mobile-navigation"
          aria-expanded={drawerOpen}
          onClick={showDrawer}
        >
          <Menu size={20} aria-hidden="true" />
        </IconButton>
        <BrandLink />
      </header>
      <div className="flex min-h-[calc(100dvh-var(--topbar-height))]">
        <aside className="sticky top-0 flex h-dvh w-64 flex-none flex-col self-start overflow-y-auto border-r-2 border-edge bg-surface max-md:hidden">
          <div className="px-[clamp(0.75rem,2vw,1.5rem)] py-[0.55rem]">
            <BrandLink />
          </div>
          {nav()}
        </aside>
        <dialog
          ref={drawer}
          id="mobile-navigation"
          aria-labelledby="drawer-title"
          onClose={() => setDrawerOpen(false)}
          onClick={event => {
            if (event.target === event.currentTarget) drawer.current?.close();
          }}
          className="inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(18rem,calc(100vw-1rem))] max-w-none border-0 border-r-2 border-edge bg-surface p-0 text-ink backdrop:bg-[hsl(var(--foreground)/.35)] dark:backdrop:bg-[#0009]"
        >
          <div className="flex min-h-full flex-col">
            <header className="flex items-center justify-between gap-2 border-b-2 border-edge p-3">
              <strong id="drawer-title">{ui('navMenu')}</strong>
              <IconButton variant="secondary" aria-label={ui('closeNav')} onClick={() => drawer.current?.close()}>
                <X size={18} aria-hidden="true" />
              </IconButton>
            </header>
            {nav(true)}
          </div>
        </dialog>
        <main
          id="noi-dung"
          ref={main}
          tabIndex={-1}
          className="main-surface bg-notebook-grid flex min-w-0 flex-1 flex-col p-[var(--app-main-inset)]"
        >
          {storageError && (
            <p className="mb-4 rounded-control border border-danger bg-danger/10 px-[0.85rem] py-[0.7rem] text-danger" role="status">
              {ui('localProgressError')}
            </p>
          )}
          {developmentPage ? (
            <PageContainer
              as="section"
              data-page="development"
              aria-labelledby="development-page-title"
              className="grid min-h-[14rem] w-full flex-1 place-items-center py-6 text-center"
            >
              <div>
                <h1
                  id="development-page-title"
                  className="m-0 font-ui text-[clamp(1.75rem,3.8vw,2.75rem)] font-bold leading-[1.15]"
                >
                  {navLabels[developmentPage.href] ?? developmentPage.label}
                </h1>
                <p className="mt-3 mb-0 inline-flex items-center gap-[0.45rem] rounded-[0.55rem] border border-dashed border-link bg-accent px-[0.7rem] py-[0.32rem] font-bold text-link">
                  <Construction size={19} aria-hidden="true" />
                  {ui('inDevelopment')}
                </p>
              </div>
            </PageContainer>
          ) : (
            children
          )}
          {(pathname === '/' || pathname.startsWith('/tai-khoan') || pathname.startsWith('/so-tay-tu-vung') || pathname.startsWith('/ngu-phap/') || pathname.startsWith('/luyen-nghe') || pathname.startsWith('/lo-trinh') || pathname.startsWith('/kiem-tra-dau-vao') || pathname.startsWith('/thi-thu') || pathname.startsWith('/luyen-viet') || pathname.startsWith('/luyen-noi') || pathname.startsWith('/dau-truong') || pathname.startsWith('/on-tap') || pathname.startsWith('/bang-xep-hang') || pathname.startsWith('/nang-cap') || pathname === '/tu-vung' || pathname.startsWith('/tu-vung/') || developmentPage) && footer}
        </main>
      </div>
      <SupportChat key={user?.id ?? 'guest'} userId={user?.id} />
    </>
  );
}
