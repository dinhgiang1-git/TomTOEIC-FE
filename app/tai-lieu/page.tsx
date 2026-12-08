import { BookOpenText, ExternalLink } from 'lucide-react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Markdown from 'react-markdown';
import { SectionHeading } from '../../components/ui/section-heading';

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
      <header className="mb-5 border-b-2 border-edge pb-[1.15rem]">
        <h1 className="m-0 mb-1.5 font-ui text-[clamp(1.75rem,3vw,2rem)] font-bold leading-[1.2] tracking-[-0.025em]">
          Thư viện tài liệu
        </h1>
        <p className="m-0 max-w-[58ch] text-ink-muted">Hướng dẫn học bằng tiếng Việt và nguồn luyện tiếng Anh miễn phí.</p>
      </header>
      <section className="mb-6 max-w-reading" aria-labelledby="phuong-phap">
        <SectionHeading id="phuong-phap">Phương pháp học</SectionHeading>
        {articles.map((article, index) => (
          <details
            className={cxArticle(index > 0)}
            key={article.file}
          >
            <summary className="min-h-11 cursor-pointer px-[0.95rem] py-[0.8rem] font-bold hover:bg-surface-muted">
              <BookOpenText size={21} aria-hidden="true" className="mx-[0.35rem] mb-[0.12rem] inline align-middle" />{' '}
              {article.title}
            </summary>
            <div className="px-[0.95rem] pb-4 [&_h3]:mt-[0.7rem] [&_h3]:mb-[0.32rem] [&_h3]:font-bold [&_p]:mt-0 [&_p]:mb-[0.65rem]">
              <Markdown components={{ h2: ({ children }) => <h3>{children}</h3> }}>
                {readFileSync(join(process.cwd(), 'content', article.file), 'utf8')}
              </Markdown>
            </div>
          </details>
        ))}
      </section>
      <section className="mb-6 max-w-reading" aria-labelledby="nguon-hoc">
        <SectionHeading id="nguon-hoc">Nguồn học miễn phí</SectionHeading>
        <ul className="m-0 grid list-none gap-3 p-0">
          {resources.map(resource => (
            <li key={resource.url}>
              <a
                className="press-effect sketch-surface flex items-center justify-between gap-[0.7rem] rounded-control border-2 border-edge bg-surface px-[0.8rem] py-[0.65rem] shadow-card no-underline hover:bg-surface-muted"
                href={resource.url}
              >
                <span>
                  <strong className="block">{resource.name}</strong>
                  <small className="block text-ui text-ink-muted">{resource.description}</small>
                </span>
                <ExternalLink size={19} aria-hidden="true" className="flex-none text-link" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function cxArticle(hasPrev: boolean) {
  return `sketch-surface rounded-control border-2 border-edge bg-surface shadow-card${hasPrev ? ' mt-[0.55rem]' : ''}`;
}
