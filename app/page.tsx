import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { GrammarShelf } from '../components/grammar-shelf';
import { HomeHero } from '../components/home-hero';
import { UiText } from '../components/ui-text';
import { VocabularyShelf } from '../components/vocabulary-shelf';

function ShelfHeading({ id, children, href }: { id: string; children: ReactNode; href: string }) {
  return <div className="shelf-heading">
    <h2 id={id}><Link href={href}>{children}</Link></h2>
  </div>;
}

export default function Home() {
  const donationQr = '/brand/donation-qr.png';
  const hasDonationQr = existsSync(join(process.cwd(), 'public', 'brand', 'donation-qr.png'));

  return (
    <>
      <div className="home">
        <HomeHero donationQr={hasDonationQr ? donationQr : null} />

        <section aria-labelledby="chu-de">
          <ShelfHeading id="chu-de" href="/tu-vung/"><UiText id="vocabularyNotebook" /></ShelfHeading>
          <p className="home-section-copy"><UiText id="vocabularyIntro" /></p>
          <VocabularyShelf />
        </section>

        <section aria-labelledby="ngu-phap">
          <ShelfHeading id="ngu-phap" href="/ngu-phap/sach/"><UiText id="grammarNotebook" /></ShelfHeading>
          <p className="home-section-copy"><UiText id="grammarIntro" /></p>
          <GrammarShelf />
        </section>
      </div>
    </>
  );
}
