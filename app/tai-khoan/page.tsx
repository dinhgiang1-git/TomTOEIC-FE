import type { Metadata } from 'next';
import { Account } from '../../components/account';
import { PageContainer } from '../../components/ui/page-container';
import { UiPageTitle } from '../../components/ui-text';

export const metadata: Metadata = {
  title: 'Tài khoản học viên — TomTOEIC',
  description:
    'Xem thống kê tiến độ học tập, quản lý hồ sơ, gói dịch vụ và bảo mật tài khoản TomTOEIC.',
};

export default function AccountPage() {
  return (
    <PageContainer variant="wide" className="pb-10">
      <UiPageTitle id="accountLabel" />
      <Account />
    </PageContainer>
  );
}
