import { Star } from 'lucide-react';
import type { ReactNode } from 'react';

type Props = { title: ReactNode; description: ReactNode; children: ReactNode };

export function StudyCatalog({ title, description, children }: Props) {
  return <div className="study-catalog">
    <header className="study-catalog-intro">
      <h1><Star aria-hidden="true" /><span>{title}</span></h1>
      <p>{description}</p>
    </header>
    {children}
  </div>;
}
