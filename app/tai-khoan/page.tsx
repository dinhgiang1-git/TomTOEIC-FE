import type { Metadata } from 'next';
import { Account } from '../../components/account';
import { Lightbulb } from 'lucide-react';

export const metadata: Metadata = { title: 'Tài khoản' };

export default function AccountPage() {
  return (
    <div className="account-layout">
      <header className="account-heading">
        <Lightbulb size={44} strokeWidth={1.5} aria-hidden="true" />
        <h1><span>Tài khoản</span></h1>
      </header>
      <Account />
    </div>
  );
}
