'use client';

import { BookOpen, BookOpenText, CalendarDays, Compass, Construction, Headphones, LibraryBig, LogIn, Menu, NotebookPen, RotateCcw, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BrandLink } from './brand-link';
import { useProgress } from './progress-provider';
import { SupportChat } from './support-chat';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useSettingsModal } from './settings-modal';
import { AccountMenu } from './account-menu';
import { usePageTitle } from './ui-text';

const navItems = [
  { href: '/', label: 'Trang chủ', icon: Compass },
  { href: '/lo-trinh/', label: 'Lộ trình học', icon: BookOpen, inDevelopment: true },
  { href: '/so-tay-tu-vung/', label: 'Sổ tay từ vựng', icon: NotebookPen, inDevelopment: true },
  { href: '/ngu-phap/', label: 'Ngữ pháp', icon: BookOpenText, inDevelopment: true },
  { href: '/luyen-nghe/', label: 'Shadowing & Dictation', icon: Headphones, inDevelopment: true },
  { href: '/on-tap/', label: 'Ôn tập', icon: RotateCcw, inDevelopment: true },
  { href: '/tu-hom-nay/', label: 'Từ hôm nay', icon: CalendarDays, inDevelopment: true },
  { href: '/tai-lieu/', label: 'Thư viện tài liệu', icon: LibraryBig, inDevelopment: true },
  { href: '/cai-dat/', label: 'Cài đặt', icon: Settings },
];

export function AppShell({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const pathname = usePathname();
  const currentHref = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const developmentPage = navItems.find(item => item.inDevelopment && item.href === currentHref);
  const { user, storageError } = useProgress();
  const showLogin = useAuthModal();
  const showSettings = useSettingsModal();
  const { t, ui } = usePreferences();
  const navLabels: Record<string, string> = { '/': t.home, '/lo-trinh/': t.roadmap, '/so-tay-tu-vung/': t.notebook, '/ngu-phap/': t.grammar, '/luyen-nghe/': t.listening, '/on-tap/': t.review, '/tu-hom-nay/': t.daily, '/tai-lieu/': t.library };
  const developmentTitle = developmentPage ? navLabels[developmentPage.href] : undefined;
  usePageTitle(developmentTitle);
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
    return pathname.startsWith(href) || pathname === href.slice(0, -1)
      || (href === '/lo-trinh/' && pathname.startsWith('/bai-hoc/'));
  }

  function nav(inDrawer = false) {
    const closeMenu = inDrawer ? () => drawer.current?.close() : undefined;
    return (
      <nav className="navigation" aria-label={ui('mainNav')}>
        {navItems.map(({ href, label, icon: Icon }) => href === '/cai-dat/' ? (
          <button key={href} type="button" className="nav-link nav-settings" aria-haspopup="dialog" onClick={() => { closeMenu?.(); showSettings(); }}>
            <Icon size={20} aria-hidden="true" /><span>{t.settings}</span>
          </button>
        ) : (
          <Link key={href} href={href} className={href === '/cai-dat/' ? 'nav-link nav-settings' : 'nav-link'}
            aria-current={isActive(href) ? (pathname.startsWith('/bai-hoc/') ? 'location' : 'page') : undefined}
            onClick={closeMenu}>
            <Icon size={20} aria-hidden="true" />
            <span>{navLabels[href] ?? label}</span>
          </Link>
        ))}
        {user ? <AccountMenu user={user} onNavigate={closeMenu} /> : <button type="button" className="button nav-account" onClick={() => { closeMenu?.(); showLogin(); }}>
          <LogIn size={20} aria-hidden="true" />{t.login}
        </button>}
      </nav>
    );
  }

  return (
    <>
      <a className="skip-link" href="#noi-dung">{ui('skipContent')}</a>
      <header className="topbar">
        <button type="button" className="button secondary icon-button" aria-label={ui('openNav')}
          aria-controls="mobile-navigation" aria-expanded={drawerOpen} onClick={showDrawer}>
          <Menu size={20} aria-hidden="true" />
        </button>
        <BrandLink />
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <div className="sidebar-brand"><BrandLink /></div>
          {nav()}
        </aside>
        <dialog ref={drawer} id="mobile-navigation" className="drawer" aria-labelledby="drawer-title"
          onClose={() => setDrawerOpen(false)} onClick={event => {
            if (event.target === event.currentTarget) drawer.current?.close();
          }}>
          <div className="drawer-inner">
            <header className="drawer-header">
              <strong id="drawer-title">{ui('navMenu')}</strong>
              <button type="button" className="button secondary icon-button" aria-label={ui('closeNav')} onClick={() => drawer.current?.close()}>
                <X size={18} aria-hidden="true" />
              </button>
            </header>
            {nav(true)}
          </div>
        </dialog>
        <main id="noi-dung" ref={main} className="main-content" tabIndex={-1}>
          {storageError && <p className="notice" role="status">{ui('localProgressError')}</p>}
          {developmentPage ? <section className="development-page" aria-labelledby="development-page-title">
            <div className="development-page-content">
              <h1 id="development-page-title">{navLabels[developmentPage.href] ?? developmentPage.label}</h1>
              <p><Construction size={19} aria-hidden="true" />{ui('inDevelopment')}</p>
            </div>
          </section> : children}
          {(pathname === '/' || pathname.startsWith('/tai-khoan') || pathname === '/tu-vung' || pathname.startsWith('/tu-vung/') || developmentPage) && footer}
        </main>
      </div>
      <SupportChat key="guest" />
    </>
  );
}
