import type { Metadata } from 'next';
import { BookOpenText, ExternalLink } from 'lucide-react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Markdown from 'react-markdown';

export const metadata: Metadata = { title: 'Thư viện tài liệu' };

const articles = [
  { file: 'tu-vung.md', title: 'Cách học từ vựng bằng thẻ lật' },
  { file: 'loi-giai.md', title: 'Cách học từ câu trả lời sai' },
];

const resources = [
  { name: 'Tài liệu và đề mẫu TOEIC', description: 'Sổ tay thí sinh và bộ câu hỏi mẫu từ ETS.', url: 'https://www.ets.org/toeic/test-takers/prepare.html' },
  { name: 'Từ vựng tiếng Anh A1–A2', description: 'Bài tập theo chủ đề cho người mới của British Council.', url: 'https://learnenglish.britishcouncil.org/free-resources/vocabulary/a1-a2' },
];

export default function Library() {
  return (
    <>
      <header className="page-intro">
        <h1>Thư viện tài liệu</h1>
        <p>Hướng dẫn học bằng tiếng Việt và nguồn luyện tiếng Anh miễn phí.</p>
      </header>
      <section className="library-section" aria-labelledby="phuong-phap">
        <h2 id="phuong-phap">Phương pháp học</h2>
        {articles.map(article => (
          <details className="article" key={article.file}>
            <summary><BookOpenText size={21} aria-hidden="true" /> {article.title}</summary>
            <div className="article-content">
              <Markdown components={{ h2: ({ children }) => <h3>{children}</h3> }}>
                {readFileSync(join(process.cwd(), 'content', article.file), 'utf8')}
              </Markdown>
            </div>
          </details>
        ))}
      </section>
      <section className="library-section" aria-labelledby="nguon-hoc">
        <h2 id="nguon-hoc">Nguồn học miễn phí</h2>
        <ul className="resource-list">
          {resources.map(resource => <li key={resource.url}>
            <a className="quick-link" href={resource.url}>
              <span><strong>{resource.name}</strong><small>{resource.description}</small></span>
              <ExternalLink size={19} aria-hidden="true" />
            </a>
          </li>)}
        </ul>
      </section>
    </>
  );
}
