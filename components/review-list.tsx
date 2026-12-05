'use client';

import Link from 'next/link';
import { getQuestions, topics, wordKey } from '../lib/content';
import { useProgress } from './progress-provider';

export function ReviewList() {
  const { progress, ready, flag } = useProgress();
  const words = topics.flatMap(topic => getQuestions(topic).flatMap(question => {
    const id = wordKey(topic, question.word);
    const saved = progress.flags[id];
    const lesson = progress.lessons[topic.slug]?.value;
    const wrong = lesson?.completed && lesson.completed[question.id] !== question.correctIndex;
    const needsPractice = wrong && (lesson.completedAt ?? 0) > (saved?.updatedAt ?? -1);
    return saved?.value || needsPractice ? [{ id, topic, word: question.word }] : [];
  }));

  if (!ready) return <p role="status">Đang tải từ cần ôn…</p>;
  if (!words.length) return <section className="empty-state">
    <h2>Chưa có từ cần ôn</h2>
    <p>Bạn có thể đánh dấu từ khó khi học hoặc quay lại đây sau khi làm trắc nghiệm.</p>
    <Link className="button primary" href="/lo-trinh/">Chọn chủ đề học</Link>
  </section>;

  return (
    <ul className="review-list">
      {words.map(({ id, topic, word }) => <li key={id}>
        <details className="review-word">
          <summary><strong lang="en">{word.term}</strong><span className="muted">{topic.title}</span></summary>
          <div className="review-definition">
            <p><strong>{word.meaning}</strong> <span className="muted">{word.ipa}</span></p>
            <p lang="en">{word.example}</p>
            <p className="muted">{word.translation}</p>
            <button className="button secondary" type="button" onClick={() => flag(id, false)}>Đã nhớ từ này</button>
          </div>
        </details>
      </li>)}
    </ul>
  );
}
