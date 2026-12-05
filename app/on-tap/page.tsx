import type { Metadata } from 'next';
import { ReviewList } from '../../components/review-list';

export const metadata: Metadata = { title: 'Ôn tập' };

export default function ReviewPage() {
  return (
    <>
      <header className="page-intro">
        <h1>Ôn tập</h1>
        <p>Thử nhớ nghĩa trước khi mở thẻ. Danh sách gồm từ bạn đã đánh dấu và từ trong các câu trả lời sai gần nhất.</p>
      </header>
      <ReviewList />
    </>
  );
}
