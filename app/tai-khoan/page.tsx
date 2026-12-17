import { Account } from '../../components/account';
import { PageContainer } from '../../components/ui/page-container';
import { UiPageTitle } from '../../components/ui-text';

export default function AccountPage() {
  return (
    <PageContainer variant="wide" className="pb-10">
      <UiPageTitle id="accountLabel" />
      <Account />
    </PageContainer>
  );
}
