import type { Metadata } from 'next';
import { Leaderboard } from '../../components/leaderboard';

export const metadata: Metadata = {
  title: 'Bảng xếp hạng — TomTOEIC',
  description:
    'Theo dõi thứ hạng học tập, chuỗi ngày học và thành tích luyện thi TOEIC trên TomTOEIC.',
};

export default function LeaderboardPage() {
  return <Leaderboard />;
}
