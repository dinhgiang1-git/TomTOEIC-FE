'use client';

import Link from 'next/link';
import { useState } from 'react';
import { auth } from '../lib/auth';
import { useProgress } from './progress-provider';
import { useAuthModal } from './auth-modal';

export function Account() {
  const { user, ready } = useProgress();
  const showLogin = useAuthModal();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  async function signOut() {
    setSending(true); setMessage('');
    try { await auth.logout(); }
    catch { setMessage('Chưa đăng xuất được. Kiểm tra kết nối rồi thử lại.'); }
    finally { setSending(false); }
  }

  if (!ready) return <p role="status">Đang tải tài khoản…</p>;
  if (!user) return <section className="empty-state account-panel">
    <h2>Chào bạn, cùng học nhé!</h2>
    <p>Đăng nhập hoặc tạo tài khoản để bắt đầu cùng TomTOEIC.</p>
    <button className="button nav-account" type="button" onClick={showLogin}>Đăng nhập / Đăng ký</button>
  </section>;

  return <section className="empty-state account-panel">
    <h2>Xin chào, {user.displayName}</h2>
    <p>{user.email}</p>
    <p>Bạn đã đăng nhập. Tiến độ học hiện được lưu trên thiết bị này.</p>
    <div className="actions">
      <Link className="button primary" href="/">Về trang chủ</Link>
      <button type="button" className="button secondary" onClick={signOut} disabled={sending}>Đăng xuất</button>
    </div>
    {message && <p role="status">{message}</p>}
  </section>;
}
