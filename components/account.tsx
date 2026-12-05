'use client';

import Image from 'next/image';
import { ChevronRight, LockKeyhole, ScrollText, Trash2, TriangleAlert, UserRound } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { auth } from '../lib/auth';
import { useProgress } from './progress-provider';
import { useAuthModal } from './auth-modal';

const policies = [
  { title: 'Giới thiệu', content: 'TomTOEIC là sổ tay tiếng Anh giúp bạn học từ vựng, nghe phát âm và ôn luyện theo cấp độ.' },
  { title: 'Điều khoản sử dụng' },
  { title: 'Quyền riêng tư', content: 'Tài khoản lưu tên, email và ảnh đại diện khi đăng nhập bằng Google. Tiến độ học hiện được lưu trên trình duyệt của thiết bị bạn sử dụng.' },
  { title: 'Thanh toán & hoàn tiền' },
  { title: 'Chính sách giá' },
  { title: 'Cung cấp dịch vụ & hoàn tiền' },
  { title: 'Điều kiện cung cấp dịch vụ' },
  { title: 'Quyền và nghĩa vụ các bên' },
  { title: 'Giải quyết khiếu nại' },
  { title: 'Ưu tiên hiển thị' },
  { title: 'Livestream bán hàng' },
  { title: 'Giao hàng' },
  { title: 'Hỗ trợ trực tuyến', content: 'Nhấn “Nhắn tin” ở góc màn hình để mở phần hỗ trợ.' },
];

export function Account() {
  const { user, ready } = useProgress();
  const showLogin = useAuthModal();
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const confirmation = useRef<HTMLDialogElement>(null);

  async function setPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get('password') || '');
    setPasswordError(true);
    if (password !== data.get('confirmPassword')) { setPasswordMessage('Mật khẩu xác nhận chưa khớp.'); return; }
    if (new TextEncoder().encode(password).length > 72) { setPasswordMessage('Mật khẩu tối đa 72 byte UTF-8.'); return; }
    setSending(true); setPasswordMessage('');
    try {
      await auth.setPassword(password, String(data.get('currentPassword') || ''));
      form.reset(); setPasswordError(false); setPasswordMessage('Đã lưu mật khẩu. Bạn có thể đăng nhập bằng email và mật khẩu này.');
    } catch (error) { setPasswordMessage(error instanceof Error ? error.message : 'Chưa lưu được mật khẩu. Hãy thử lại.'); }
    finally { setSending(false); }
  }

  async function deactivate() {
    if (deleting) return;
    setDeleting(true); setDeleteError('');
    try { await auth.deactivate(); confirmation.current?.close(); }
    catch (error) { setDeleteError(error instanceof Error ? error.message : 'Chưa xoá được tài khoản. Hãy thử lại.'); }
    finally { setDeleting(false); }
  }

  if (!ready) return <p role="status">Đang tải tài khoản…</p>;
  if (!user) return <section className="empty-state account-panel">
    <h2>Chào bạn, cùng học nhé!</h2>
    <p>Đăng nhập hoặc tạo tài khoản để quản lý tài khoản của bạn.</p>
    <button className="button nav-account" type="button" onClick={showLogin}>Đăng nhập / Đăng ký</button>
  </section>;

  const avatar = user.avatarUrl && user.avatarUrl !== failedAvatar ? user.avatarUrl : '/brand/tom-toeic-avatar-stylized.webp';
  return <div className="account-sections">
    <section className="account-card" aria-labelledby="account-identity-title">
      <h2 id="account-identity-title"><UserRound size={19} aria-hidden="true" />Tài khoản</h2>
      <div className="account-profile">
        <Image className="account-avatar" src={avatar} alt="" width={72} height={72} unoptimized referrerPolicy="no-referrer" onError={() => setFailedAvatar(avatar)} />
        <div><h3>{user.displayName}</h3><p>{user.email}</p></div>
      </div>
    </section>
    <section className="account-card" aria-labelledby="account-password-title">
      <h2 id="account-password-title"><LockKeyhole size={19} aria-hidden="true" />Đặt mật khẩu</h2>
      <p>Đặt mật khẩu để đăng nhập bằng email. Nếu đã có mật khẩu, hãy nhập mật khẩu hiện tại để thay đổi.</p>
      <form className="account-password-form" onSubmit={setPassword}>
        <fieldset disabled={sending || deleting}>
          <label className="sr-only" htmlFor="current-password">Mật khẩu hiện tại (nếu đã đặt)</label>
          <input id="current-password" name="currentPassword" type="password" autoComplete="current-password" maxLength={72} placeholder="Mật khẩu hiện tại (nếu đã đặt)" />
          <label className="sr-only" htmlFor="new-password">Mật khẩu mới (tối thiểu 8 ký tự)</label>
          <input id="new-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} placeholder="Mật khẩu mới (tối thiểu 8 ký tự)" />
          <label className="sr-only" htmlFor="confirm-password">Xác nhận mật khẩu mới</label>
          <input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={72} placeholder="Xác nhận mật khẩu mới" />
          <button type="submit" className="button account-action">{sending ? 'Đang lưu…' : 'Đặt mật khẩu'}</button>
        </fieldset>
        {passwordMessage && <p className={passwordError ? 'account-error' : 'account-success'} role={passwordError ? 'alert' : 'status'}>{passwordMessage}</p>}
      </form>
    </section>
    <section className="account-card" aria-labelledby="account-legal-title">
      <h2 id="account-legal-title"><ScrollText size={19} aria-hidden="true" />Pháp lý</h2>
      <p>Thông tin và chính sách của TomTOEIC.</p>
      <div className="account-policies">
        {policies.map(policy => <details key={policy.title}>
          <summary>{policy.title}<ChevronRight size={18} aria-hidden="true" /></summary>
          <p>{policy.content || 'Nội dung chính sách này chưa được công bố. Chúng tôi sẽ cập nhật tại đây khi có thông tin chính thức.'}</p>
        </details>)}
      </div>
    </section>
    <section className="account-card account-danger" aria-labelledby="account-danger-title">
      <h2 id="account-danger-title"><TriangleAlert size={19} aria-hidden="true" />Vùng nguy hiểm</h2>
      <p>Vô hiệu hoá tài khoản và kết thúc mọi phiên đăng nhập. Dữ liệu được giữ lại; đăng nhập lại để khôi phục tài khoản.</p>
      <button className="button account-action" type="button" disabled={sending || deleting} onClick={() => { setDeleteError(''); confirmation.current?.showModal(); }}><Trash2 size={19} aria-hidden="true" />Xoá tài khoản</button>
    </section>
    <dialog ref={confirmation} className="account-confirm" aria-labelledby="account-confirm-title" onCancel={event => { if (deleting) event.preventDefault(); }}>
      <h2 id="account-confirm-title">Xoá tài khoản?</h2>
      <p>Tài khoản sẽ được vô hiệu hoá và đăng xuất trên mọi thiết bị. Bạn có thể đăng nhập lại để khôi phục. Dữ liệu học trên thiết bị vẫn được giữ lại.</p>
      {deleteError && <p className="account-error" role="alert">{deleteError}</p>}
      <div className="actions">
        <button className="button secondary" type="button" disabled={deleting} onClick={() => confirmation.current?.close()}>Huỷ</button>
        <button className="button account-action" type="button" disabled={deleting} onClick={deactivate}>{deleting ? 'Đang xử lý…' : 'Xác nhận xoá'}</button>
      </div>
    </dialog>
  </div>;
}
