'use client';

import Image from 'next/image';
import Link from 'next/link';
import { LogOut, UserRound } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { auth, type AuthUser } from '../lib/auth';
import { usePreferences } from './preferences-provider';

function Avatar({ user }: { user: AuthUser }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = user.avatarUrl && user.avatarUrl !== failedUrl ? user.avatarUrl : '/brand/tom-toeic-avatar-stylized.webp';
  return <span className="user-avatar"><Image src={url} alt="" width={42} height={42} unoptimized referrerPolicy="no-referrer" onError={() => { if (user.avatarUrl) setFailedUrl(user.avatarUrl); }} /></span>;
}

function Identity({ user }: { user: AuthUser }) {
  return <><Avatar user={user} /><span className="user-identity"><strong title={user.displayName}>{user.displayName}</strong><small title={user.email}>{user.email}</small></span></>;
}

const labels = {
  vi: { logout:'Đăng xuất', working:'Đang đăng xuất…', error:'Chưa đăng xuất được. Hãy thử lại.', menu:'Menu tài khoản' },
  en: { logout:'Sign out', working:'Signing out…', error:'Could not sign out. Please try again.', menu:'Account menu' },
  zh: { logout:'退出登录', working:'正在退出…', error:'无法退出，请重试。', menu:'账户菜单' },
  ja: { logout:'ログアウト', working:'ログアウト中…', error:'ログアウトできませんでした。もう一度お試しください。', menu:'アカウントメニュー' },
  ko: { logout:'로그아웃', working:'로그아웃 중…', error:'로그아웃하지 못했습니다. 다시 시도하세요.', menu:'계정 메뉴' },
  th: { logout:'ออกจากระบบ', working:'กำลังออกจากระบบ…', error:'ออกจากระบบไม่ได้ โปรดลองอีกครั้ง', menu:'เมนูบัญชี' },
};

export function AccountMenu({ user, onNavigate }: { user: AuthUser; onNavigate?: () => void }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const { t, preferences } = usePreferences();
  const text = labels[preferences.language];

  const updatePosition = useCallback(() => {
    const button = trigger.current, menu = panel.current;
    if (!button || !menu) return;
    const rect = button.getBoundingClientRect();
    const width = menu.offsetWidth || Math.min(272, window.innerWidth - 24);
    const height = menu.offsetHeight || 240;
    const beside = window.innerWidth >= 768 && rect.right + 12 + width <= window.innerWidth - 12;
    setPosition({ left: Math.max(12, Math.min(beside ? rect.right + 12 : rect.left, window.innerWidth - width - 12)), top: Math.max(12, Math.min(beside ? rect.bottom - height : rect.top - height - 10, window.innerHeight - height - 12)) });
  }, []);
  useEffect(() => {
    if (!open) return;
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [open, updatePosition]);

  function close() { panel.current?.hidePopover(); }
  function navigate() { close(); onNavigate?.(); }
  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'));
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
    items[next]?.focus();
  }
  async function logout() {
    if (sending) return;
    setSending(true); setError('');
    try { await auth.logout(); close(); onNavigate?.(); }
    catch { setError(text.error); }
    finally { setSending(false); }
  }

  return <div className="nav-user-slot">
    <button ref={trigger} type="button" className="button nav-user" popoverTarget={id} aria-haspopup="menu" aria-expanded={open}
      aria-label={`${text.menu}: ${user.displayName}`} onClick={updatePosition}
      onKeyDown={event => {
        if (event.key !== 'ArrowDown') return;
        event.preventDefault(); updatePosition(); panel.current?.showPopover();
        requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus());
      }}>
      <Identity user={user} />
    </button>
    <div id={id} ref={panel} popover="auto" role="menu" aria-label={text.menu} className="account-popover" style={position}
      onKeyDown={moveFocus} onToggle={event => { setOpen(event.newState === 'open'); if (event.newState === 'open') updatePosition(); }}>
      <div className="account-popover-header"><Identity user={user} /></div>
      <div className="account-popover-actions">
        <Link role="menuitem" href="/tai-khoan/" onClick={navigate}><UserRound size={20} aria-hidden="true"/>{t.account}</Link>
      </div>
      <button role="menuitem" type="button" className="account-popover-logout" disabled={sending} onClick={logout}><LogOut size={20} aria-hidden="true"/>{sending ? text.working : text.logout}</button>
      {error && <p className="account-popover-error" role="alert">{error}</p>}
    </div>
  </div>;
}
