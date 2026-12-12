'use client';

import { useEffect, useState } from 'react';
import { computeShelfGrammarBookProgress, grammarProgressEvent, readGrammarProgressV2, type GrammarProgressV2 } from '../lib/grammar-progress';
import { summarizeShelfProgress, bookProgressPresentation, type BookProgressDisplay } from '../lib/book-progress';
import { usePreferences } from './preferences-provider';
import type { GrammarBookDto } from '../lib/grammar-api';
import { useGrammarResource } from './use-grammar-resource';
import { ListSkeleton } from './ui/loading-skeleton';
import { ApiFeedback } from './api-feedback';
import { StudyBookGrid } from './study-book-grid';
import { SeriesProgressPill } from './ui/series-progress-pill';
import { UiText } from './ui-text';

export function GrammarShelf({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  const resource = useGrammarResource<GrammarBookDto[]>('/books');
  const {ui}=usePreferences();
  const [progress,setProgress]=useState<GrammarProgressV2>();
  useEffect(()=>{
    const sync=()=>setProgress(readGrammarProgressV2());
    const visible=()=>{if(document.visibilityState!=='hidden')sync();};
    sync();
    window.addEventListener(grammarProgressEvent,sync);window.addEventListener('pageshow',sync);window.addEventListener('storage',sync);window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible);
    return()=>{window.removeEventListener(grammarProgressEvent,sync);window.removeEventListener('pageshow',sync);window.removeEventListener('storage',sync);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible);};
  },[]);
  function bookProgress(book:GrammarBookDto):BookProgressDisplay|undefined {
    if(!book.patternCount||!book.progressLessons)return;
    if(!progress)return {percent:0,loading:true};
    const value=computeShelfGrammarBookProgress(progress,book.slug,book.patternCount,book.progressLessons);
    if(!value)return;
    const display={percent:value.rawPercent,started:value.started,completed:value.completed,knownCount:value.masteredCount,totalCount:book.patternCount,unitShort:ui('patternShort')};
    const view=bookProgressPresentation(display)!;
    return {...display,detailLabel:`${ui('bookProgressGrammar',{mastered:value.masteredCount,total:book.patternCount,percent:value.completed?'100%':value.started&&value.rawPercent>0&&value.rawPercent<1?'<1%':view.label})} · ${ui('bookLocalProgress')}`};
  }
  const displays=resource.data?.map(bookProgress);
  const series=summarizeShelfProgress(displays?.filter((_,index)=>resource.data![index].patternCount>0)??[]);
  return (
    <section
      className="@container scroll-mt-[calc(var(--topbar-height)+0.75rem)] [&+&]:mt-[clamp(1.4rem,2.5vw,2rem)]"
      id="cap-do-ngu-phap"
      aria-labelledby="cap-do-ngu-phap-title"
    >
      <Heading
        className="m-0 mb-[0.85rem] flex items-center gap-[clamp(0.5rem,1.5vw,0.85rem)] text-[1.05rem] font-bold leading-[1.25] text-link shelf-heading"
        id="cap-do-ngu-phap-title"
      >
        <span className="rounded-[0.45rem] border border-[color-mix(in_srgb,var(--app-link)_27%,transparent)] bg-[color-mix(in_srgb,var(--app-action)_13%,var(--app-surface))] px-[0.6rem] py-1">
          <UiText id="grammarSeries" />
        </span>
        <span className="shelf-dash" aria-hidden="true"/><SeriesProgressPill value={series} label={series?ui('bookMasteredSummary',{known:series.knownCount,total:series.totalCount}):''}/>
      </Heading>
      {!resource.data ? <ApiFeedback error={resource.error} retry={resource.retry} loading={<ListSkeleton kind="books" count={2} />} /> : resource.data.length ? <StudyBookGrid
        books={resource.data.map((book,index) => ({
          href: `/ngu-phap/${book.level.toLowerCase().replace(/c1[–-]c2|^c1$/, 'c1-c2')}/?book=${encodeURIComponent(book.slug)}`,
          level: { slug: book.level.toLowerCase().replace(/c1[–-]c2|^c1$/, 'c1-c2'), label: book.level },
          title: book.title,
          progress: displays?.[index],
          summary: displays?.[index]?.started?<strong className={displays[index]?.completed?'text-success':''}>{ui(displays[index]?.completed?'grammarCompleteSummary':'bookMasteredSummary',{known:displays[index]?.knownCount??0,total:book.patternCount})}</strong>:<UiText id="lessonCount" values={{ count: book.lessonCount }} />,
        }))}
      /> : <p className="text-sm text-ink-muted"><UiText id="noLessons" /></p>}
    </section>
  );
}
