import { Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageContainer } from './ui/page-container';

type Props = { title: ReactNode; description: ReactNode; children: ReactNode };

export function StudyCatalog({ title, description, children }: Props) {
  return (
    <PageContainer data-page="catalog" className="py-[clamp(0.8rem,3vw,2.25rem)]">
      <header className="mb-[clamp(1.5rem,4vw,2.5rem)]">
        <h1 className="m-0 flex items-center gap-[0.6rem] font-ui text-[clamp(1.8rem,3.7vw,2.8rem)] font-bold leading-[1.15]">
          <Star
            aria-hidden="true"
            className="h-[0.92em] w-[0.92em] flex-none fill-accent stroke-[1.5] text-link"
          />
          <span className="bg-[linear-gradient(transparent_57%,hsl(var(--accent))_57%_94%,transparent_94%)] px-[0.12em]">
            {title}
          </span>
        </h1>
        <p className="mt-[0.7rem] mb-0 text-ink-muted">{description}</p>
      </header>
      {children}
    </PageContainer>
  );
}
