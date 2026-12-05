import type { Metadata } from 'next';
import { Account } from '../../components/account';

export const metadata: Metadata = { title: 'Tài khoản' };

export default function AccountPage() {
  return (
    <div className="account-layout">
      <header className="page-intro">
        <h1>Tài khoản</h1>
        <p>Đăng nhập bằng email hoặc tài khoản Google để bắt đầu học.</p>
      </header>
      <Account />
    </div>
  );
}
