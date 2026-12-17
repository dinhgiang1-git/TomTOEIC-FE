'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Sparkles, LayoutDashboard, LogOut, UserRound } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { auth, type AuthUser } from '../lib/auth';
import { tierLabel, type BillingTier, type Entitlement } from '../lib/billing-api';
import { usePreferences } from './preferences-provider';
import { useEntitlement } from './use-entitlement';
import { RankFrame } from './rank-frame';
import { RoleBadge, roleLabel } from './role-badge';
import { MembershipBadge } from './membership-badge';
import styles from './membership.module.css';
import premium from './premium-frame.module.css';
import { Button } from './ui/button';

function Avatar({ user, rank }: { user: AuthUser; rank?: number }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url =
    user.avatarUrl && user.avatarUrl !== failedUrl
      ? user.avatarUrl
      : '/brand/tom-toeic-avatar-stylized.webp';
  return (
    <span className={styles.avatar}>
      <Image
        src={url}
        alt=""
        width={44}
        height={44}
        unoptimized
        referrerPolicy="no-referrer"
        className="block h-full w-full object-cover"
        onError={() => {
          if (user.avatarUrl) setFailedUrl(user.avatarUrl);
        }}
      />
      <RankFrame rank={rank} />
    </span>
  );
}

function Identity({
  user,
  rank,
  tier,
  en,
  detail = false,
}: {
  user: AuthUser;
  rank?: number;
  tier?: BillingTier;
  en: boolean;
  detail?: boolean;
}) {
  return (
    <>
      <Avatar user={user} rank={rank} />
      <span className={styles.identity}>
        <strong title={user.displayName}>{user.displayName}</strong>
        {detail && <small>{user.email}</small>}
        {user.role !== 'USER' ? (
          <RoleBadge role={user.role} en={en} />
        ) : (
          tier && <MembershipBadge tier={tier} en={en} />
        )}
      </span>
    </>
  );
}

const labels = {
  vi: {
    logout: 'Đăng xuất',
    working: 'Đang đăng xuất…',
    error: 'Chưa đăng xuất được. Hãy thử lại.',
    menu: 'Menu tài khoản',
  },
  en: {
    logout: 'Sign out',
    working: 'Signing out…',
    error: 'Could not sign out. Please try again.',
    menu: 'Account menu',
  },
};

export function AccountMenu({
  user,
  rank,
  entitlement: providedEntitlement,
  onNavigate,
}: {
  user: AuthUser;
  rank?: number;
  entitlement?: Entitlement | null;
  onNavigate?: () => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const { t, preferences } = usePreferences();
  const fetchedEntitlement = useEntitlement(
    providedEntitlement === undefined && user.role === 'USER' ? user.id : null
  );
  const entitlement = providedEntitlement !== undefined ? providedEntitlement : fetchedEntitlement;
  const en = preferences.language === 'en';
  const text = labels[preferences.language];

  const updatePosition = useCallback(() => {
    const button = trigger.current;
    const menu = panel.current;
    if (!button || !menu) return;
    const rect = button.getBoundingClientRect();
    const width = menu.offsetWidth || Math.min(272, window.innerWidth - 24);
    const height = menu.offsetHeight || 240;
    const beside = window.innerWidth >= 768 && rect.right + 12 + width <= window.innerWidth - 12;
    setPosition({
      left: Math.max(
        12,
        Math.min(beside ? rect.right + 12 : rect.left, window.innerWidth - width - 12)
      ),
      top: Math.max(
        12,
        Math.min(
          beside ? rect.bottom - height : rect.top - height - 10,
          window.innerHeight - height - 12
        )
      ),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', updatePosition);
    updatePosition();
    return () => window.removeEventListener('resize', updatePosition);
  }, [open, updatePosition, entitlement?.tier]);

  function close() {
    panel.current?.hidePopover();
  }
  function navigate() {
    close();
    onNavigate?.();
  }
  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : event.key === 'ArrowDown'
            ? (index + 1) % items.length
            : (index - 1 + items.length) % items.length;
    items[next]?.focus();
  }
  async function logout() {
    if (sending) return;
    setSending(true);
    setError('');
    try {
      await auth.logout();
      close();
      onNavigate?.();
    } catch {
      setError(text.error);
    } finally {
      setSending(false);
    }
  }

  const menuItemClass =
    'flex w-full account-menu-item min-h-[var(--ctrl-h-md)] items-center gap-2 border-0 bg-transparent px-3 py-1.5 text-left font-inherit text-ink-muted no-underline hover:bg-surface-muted hover:text-ink focus-visible:bg-surface-muted focus-visible:text-ink focus-visible:-outline-offset-4';

  return (
    <div className="w-full flex-none">
      <Button
        ref={trigger}
        variant="secondary"
        popoverTarget={id}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${text.menu}: ${user.displayName}${user.role !== 'USER' ? ', ' + roleLabel(user.role, en) : entitlement ? ', ' + tierLabel(entitlement.tier, en) : ''}${rank ? (en ? ', Points rank ' : ', Hạng điểm ') + rank : ''}`}
        onClick={updatePosition}
        data-role={user.role}
        data-tier={entitlement?.tier}
        className={`account-trigger ${styles.trigger} ${entitlement?.tier === 'INTENSIVE' ? premium.frame : ''}`}
        onKeyDown={event => {
          if (event.key !== 'ArrowDown') return;
          event.preventDefault();
          updatePosition();
          panel.current?.showPopover();
          requestAnimationFrame(() =>
            panel.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
          );
        }}
      >
        <span aria-hidden="true" className={styles.rimLight} />
        <Identity user={user} rank={rank} tier={entitlement?.tier} en={en} />
        {(user.role === 'OWNER' || entitlement?.tier === 'INTENSIVE') && (
          <span className={styles.sky} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </span>
        )}
      </Button>

      <div
        id={id}
        ref={panel}
        popover="auto"
        role="menu"
        aria-label={text.menu}
        style={position}
        onKeyDown={moveFocus}
        onToggle={event => {
          setOpen(event.newState === 'open');
          if (event.newState === 'open') updatePosition();
        }}
        className="fixed inset-auto m-0 max-h-[calc(100dvh-24px)] w-[min(17rem,calc(100vw-24px))] overflow-y-auto overscroll-contain rounded-control border-2 border-edge bg-surface p-0 font-ui text-ui leading-[1.45] text-ink shadow-card"
      >
        <div className={styles.detail}>
          <Identity user={user} rank={rank} tier={entitlement?.tier} en={en} detail />
        </div>
        <div className="py-[0.3rem]">
          {user.role !== 'USER' && (
            <Link role="menuitem" href="/admin/" onClick={navigate} className={menuItemClass}>
              <LayoutDashboard size={16} aria-hidden="true" className="flex-none" />
              Dashboard
            </Link>
          )}
          <Link role="menuitem" href="/tai-khoan/" onClick={navigate} className={menuItemClass}>
            <UserRound size={16} aria-hidden="true" className="flex-none" />
            {t.account}
          </Link>
          <Link role="menuitem" href="/nang-cap/" onClick={navigate} className={menuItemClass}>
            <Sparkles size={16} aria-hidden="true" className="flex-none" />
            {en ? 'Membership plans' : 'Các gói thành viên'}
          </Link>
        </div>
        <button
          role="menuitem"
          type="button"
          disabled={sending}
          onClick={logout}
          className={`${menuItemClass} border-t-2 border-edge disabled:cursor-wait disabled:opacity-60`}
        >
          <LogOut size={16} aria-hidden="true" className="flex-none" />
          {sending ? text.working : text.logout}
        </button>
        {error && (
          <p className="m-0 px-3 py-1.5 text-caption text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
