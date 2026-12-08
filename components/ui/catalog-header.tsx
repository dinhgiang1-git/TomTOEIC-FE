import { ChevronLeft, Sparkles } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { UiText } from '../ui-text';

export function CatalogHeader({ title, description, icon }: {
  title: ReactNode;
  description: ReactNode;
  icon: ReactNode;
}) {
  return <header className="mb-6">
    <Link className="mb-3 inline-flex items-center gap-1 text-sm text-link underline underline-offset-4" href="/">
      <ChevronLeft size={16} aria-hidden="true" />
      <UiText id="backHome" />
    </Link>
    <h1 className="m-0 flex items-center gap-2.5 text-[clamp(1.65rem,3.2vw,2.35rem)] font-bold leading-tight">
      {icon}
      <Sparkles className="size-7 shrink-0 text-link" aria-hidden="true" />
      <span>{title}</span>
    </h1>
    <p className="mb-0 mt-2 text-sm text-ink-muted">{description}</p>
  </header>;
}
