'use client';

import { BookOpen, ChevronRight, Star } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { grammarBookPath, grammarLessonPath, grammarProgressId, toGrammarPattern, type GrammarBookDto, type GrammarLessonDto, type GrammarPatternDto } from '../lib/grammar-api';
import { GrammarLessonView, readGrammarProgress, type GrammarProgressMap } from './grammar-lesson';
import { useGrammarResource } from './use-grammar-resource';
import { ApiFeedback } from './api-feedback';
import { usePreferences } from './preferences-provider';
import { Card } from './ui/card';
import { EmptyState } from './ui/empty-state';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';

export function GrammarBook({ level }: { level: { slug: string; label: string } }) {
  const { preferences } = usePreferences();
  const search = useSearchParams();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => en ? english : vi;
  const bookSlug = search.get('book') || level.slug;
  const books = useGrammarResource<GrammarBookDto[]>('/books');
  const book = books.data?.find(item => item.slug === bookSlug);
  const lessons = useGrammarResource<GrammarLessonDto[]>(book ? `${grammarBookPath(book.slug)}/lessons` : null);
  // Old FE bookmarks omitted the level prefix. Resolve only inside this book.
  const queryLesson = search.get('lesson');
  const selectedIndex = lessons.data?.findIndex(item => item.slug === queryLesson || item.slug === `${book?.slug}-${queryLesson}`) ?? -1;
  const selected = selectedIndex >= 0 ? lessons.data?.[selectedIndex] : undefined;
  const patterns = useGrammarResource<GrammarPatternDto[]>(book && selected ? `${grammarLessonPath(book.slug, selected.slug)}/patterns` : null);
  const [progress, setProgress] = useState<GrammarProgressMap>({});
  useEffect(() => { setProgress(readGrammarProgress()); }, [selected?.id, bookSlug]);
  const learned = lessons.data?.reduce((sum, item) => {
    const saved = progress[grammarProgressId(bookSlug, item.id)];
    return sum + (Array.isArray(saved) ? new Set(saved.filter(index => index >= 0 && index < item.patternCount)).size : 0);
  }, 0) ?? 0;
  const number = Number(search.get('pattern'));
  const patternQuery = search.get('pattern');
  const studying = !!selected && !!patternQuery;
  const lessonTitle = (item: GrammarLessonDto) => (en ? item.titleEn || item.titleVi : item.titleVi || item.titleEn) || item.slug;
  const preview = (item: GrammarLessonDto) => ({ slug: item.slug, position: item.position, title: lessonTitle(item), category: item.topicVi ?? '', summary: '', patternCount: item.patternCount });
  const href = (lesson?: string, pattern?: number) => `/ngu-phap/${level.slug}/?book=${encodeURIComponent(bookSlug)}${lesson ? `&lesson=${encodeURIComponent(lesson)}` : ''}${pattern ? `&pattern=${pattern}` : ''}`;
  return <PageContainer as="section" data-page="catalog" className="@container py-[clamp(0.8rem,3vw,2.25rem)]">
    {!studying && <header className="mb-6">
      <nav aria-label={label('Điều hướng phân cấp', 'Breadcrumb')} className="mb-3 flex flex-wrap items-center gap-1.5 text-sm text-ink-muted">
        <Link className="text-link underline underline-offset-4" href="/">
          {label('Trang chủ', 'Home')}
        </Link>
        <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
        <Link className="text-link underline underline-offset-4" href="/ngu-phap/sach/">
          {label('Bộ ngữ pháp', 'Grammar collection')}
        </Link>
        <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
        {selected ? (
          <>
            <Link className="text-link underline underline-offset-4" href={href()}>
              {book?.title ?? label(`Ngữ pháp ${level.label}`, `${level.label} grammar`)}
            </Link>
            <ChevronRight size={14} className="shrink-0 opacity-70" aria-hidden="true" />
            <span aria-current="page" className="font-medium text-ink">
              {lessonTitle(selected)}
            </span>
          </>
        ) : (
          <span aria-current="page" className="font-medium text-ink">
            {book?.title ?? label(`Ngữ pháp ${level.label}`, `${level.label} grammar`)}
          </span>
        )}
      </nav>
      <h1 className="m-0 flex items-start gap-3 text-[clamp(1.7rem,3.5vw,2.5rem)] font-bold leading-tight"><Star className="mt-1 size-9 shrink-0 fill-accent stroke-[1.5] text-link" aria-hidden="true" /><span>{selected ? lessonTitle(selected) : book?.title ?? label(`Ngữ pháp ${level.label}`, `${level.label} grammar`)}</span></h1>
      <p className="mb-0 mt-3 text-sm text-ink-muted">{selected ? selected.topicVi : book?.description}</p>
    </header>}
    {!books.data ? <ApiFeedback error={books.error} retry={books.retry} /> : !book ? <EmptyState title={label('Chưa có sách ngữ pháp cho cấp độ này', 'No grammar book for this level yet')} /> : !lessons.data ? <ApiFeedback error={lessons.error} retry={lessons.retry} /> : queryLesson && !selected ? <EmptyState title={label('Không tìm thấy bài học trong sách này', 'Lesson not found in this book')} /> : selected ? (
      !patterns.data ? <ApiFeedback error={patterns.error} retry={patterns.retry} /> : patternQuery && !(Number.isInteger(number) && number > 0 && number <= patterns.data.length) ? <EmptyState title={label('Không tìm thấy mẫu ngữ pháp', 'Grammar pattern not found')} /> : !patterns.data.length ? <EmptyState title={label('Bài học chưa có mẫu ngữ pháp', 'No patterns in this lesson yet')} /> : <GrammarLessonView
        key={selected.id} levelSlug={level.slug} lesson={preview(selected)} lessonNumber={selected.position}
        progressId={grammarProgressId(bookSlug, selected.id)} bookSlug={bookSlug}
        bookTitle={book.title} bookHref={href()}
        patterns={patterns.data.map(item => toGrammarPattern(item, bookSlug, selected.slug))}
        prevLesson={selectedIndex > 0 ? preview(lessons.data[selectedIndex - 1]) : undefined}
        nextLesson={selectedIndex < lessons.data.length - 1 ? preview(lessons.data[selectedIndex + 1]) : undefined}
      />
    ) : !lessons.data.length ? <EmptyState title={label('Sách chưa có bài học', 'No lessons yet')} /> : <>
      <Card padding="lg" className="mb-5 grid gap-3"><div className="flex items-center justify-between gap-2"><h2 className="text-base font-bold">{label('Tiến độ cuốn sách', 'Book progress')}</h2><span className="text-sm text-ink-muted">{learned}/{book.patternCount} {label('mẫu', 'patterns')}</span></div><ProgressBar value={learned} max={Math.max(1, book.patternCount)} aria-label={label('Tiến độ cuốn sách', 'Book progress')} /><p className="m-0 text-xs text-ink-muted">{label('Tiến độ lưu trên trình duyệt này.', 'Progress is saved in this browser.')}</p></Card>
      <ol className="m-0 grid list-none gap-4 p-0 @[42rem]:grid-cols-2">{lessons.data.map(item => <li key={item.id} className="notebook-card-hit"><Link href={href(item.slug, item.patternCount > 0 ? 1 : undefined)} className="notebook-card sketch-surface group grid h-full grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-4 rounded-control border border-edge bg-surface p-4 text-ink no-underline shadow-card transition-colors hover:border-link sm:p-5"><span className="grid size-10 place-items-center rounded-control bg-ink text-lg font-bold text-surface">{item.position}</span><div className="grid gap-2"><h2 className="m-0 text-[1.05rem] font-bold leading-snug group-hover:text-link"><span className="notebook-card-mark">{lessonTitle(item)}</span></h2>{item.topicVi && <p className="m-0 text-sm text-ink-muted">{item.topicVi}</p>}<p className="m-0 flex items-center gap-1.5 text-xs text-ink-muted"><BookOpen size={14} />{item.patternCount} {label('mẫu ngữ pháp', 'grammar patterns')}</p></div></Link></li>)}</ol>
    </>}
  </PageContainer>;
}
