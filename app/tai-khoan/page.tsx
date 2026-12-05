import { Account } from '../../components/account';
import { Lightbulb } from 'lucide-react';

import { UiPageTitle, UiText } from '../../components/ui-text';

export default function AccountPage() {
  return (
    <div className="account-layout">
      <UiPageTitle id="accountLabel" />
      <header className="account-heading">
        <Lightbulb size={44} strokeWidth={1.5} aria-hidden="true" />
        <h1><span><UiText id="accountLabel" /></span></h1>
      </header>
      <Account />
    </div>
  );
}
