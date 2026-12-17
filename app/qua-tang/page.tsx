import type { Metadata } from 'next';
import { GiftRedeemPage } from '../../components/gift-redeem';

export const metadata: Metadata = {
  title: 'Đổi mã quà tặng — TomTOEIC',
  description:
    'Nhập mã quà tặng để kích hoạt gói học Pro hoặc điểm AI trên tài khoản TomTOEIC của bạn.',
};

export default function QuaTangPage() {
  return <GiftRedeemPage />;
}
