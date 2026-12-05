import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="empty-state">
      <h1>Không tìm thấy trang</h1>
      <p>Trang này có thể đã thay đổi địa chỉ. Bạn có thể chọn một bài khác trong lộ trình.</p>
      <Link className="button primary" href="/lo-trinh/">Về lộ trình</Link>
    </section>
  );
}
