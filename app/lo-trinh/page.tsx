import type { Metadata } from 'next';
import { CourseProgress, TopicList } from '../../components/topic-list';

export const metadata: Metadata = { title: 'Lộ trình học' };

export default function Roadmap() {
  return (
    <>
      <header className="page-intro">
        <h1>Lộ trình học</h1>
        <p>Bắt đầu từ những tình huống công việc thường gặp. Mỗi chủ đề gồm thẻ từ vựng và bài trắc nghiệm ngắn.</p>
      </header>
      <section aria-labelledby="chu-de">
        <div className="section-head"><h2 id="chu-de">Chủ đề học</h2><CourseProgress /></div>
        <TopicList />
      </section>
    </>
  );
}
