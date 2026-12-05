import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TopicList } from '../../../components/topic-list';
import { topicsForBook, vocabularyBooks } from '../../../lib/vocabulary-levels';

type Props = { params: Promise<{ level: string }> };

export function generateStaticParams() {
  return vocabularyBooks.map(({ slug }) => ({ level: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { level: slug } = await params;
  const book = vocabularyBooks.find(item => item.slug === slug);
  return { title: book && `Từ vựng ${book.name} ${book.level.label}` };
}

export default async function VocabularyLevelPage({ params }: Props) {
  const { level: slug } = await params;
  const book = vocabularyBooks.find(item => item.slug === slug);
  if (!book) notFound();
  const { name, level } = book;
  const topics = topicsForBook(slug);

  return <section className="study-stack">
    <Link className="text-link" href={`/tu-vung/#bo-${name.toLowerCase()}`}>Về bộ từ {name}</Link>
    <header className="page-intro">
      <h1>Từ vựng {name} {level.label}</h1>
      {topics.length > 0 && <p>Chọn một chủ đề để học thẻ từ và làm trắc nghiệm.</p>}
    </header>
    {topics.length > 0 ? <TopicList items={topics} /> : <div className="empty-state study-stack">
      <h2>Chưa có bài ở cấp độ này</h2>
      {name === 'TOEIC' && <>
        <p>Bạn có thể thử bài Văn phòng trong bộ A1.</p>
        <Link className="button primary" href="/tu-vung/a1/">Xem bộ A1</Link>
      </>}
    </div>}
  </section>;
}
