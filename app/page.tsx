import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { GrammarShelf } from '../components/grammar-shelf';
import { HomeHero } from '../components/home-hero';
import { PageContainer } from '../components/ui/page-container';
import { SectionHeading } from '../components/ui/section-heading';
import { UiText } from '../components/ui-text';
import { VocabularyShelf } from '../components/vocabulary-shelf';

export const metadata: Metadata = {
  title: 'TomTOEIC — Học Tiếng Anh Cùng Tom & Jerry',
  description:
    'Luyện thi TOEIC miễn phí cùng Tom & Jerry: từ vựng theo chủ đề, ngữ pháp, luyện nghe Dictation/Shadowing, luyện nói, luyện viết và thi thử TOEIC.',
};

function ShelfHeading({ id, children, href }: { id: string; children: ReactNode; href: string }) {
  return (
    <SectionHeading id={id} level={2} lined>
      <Link href={href} className="no-underline hover:text-link focus-visible:text-link">
        {children}
      </Link>
    </SectionHeading>
  );
}

export default function Home() {
  const donationQr = '/brand/donation-qr.png';
  const hasDonationQr = existsSync(join(process.cwd(), 'public', 'brand', 'donation-qr.png'));

  return (
    <PageContainer data-page="home" className="grid gap-[var(--home-gap)]">
      <HomeHero donationQr={hasDonationQr ? donationQr : null} />

      <section aria-labelledby="chu-de">
        <ShelfHeading id="chu-de" href="/tu-vung/">
          <UiText id="vocabularySetsTitle" />
        </ShelfHeading>
        <p className="mt-[0.4rem] mb-[0.9rem] text-ink-muted">
          <UiText id="vocabularyIntro" />
        </p>
        <VocabularyShelf />
      </section>

      <section aria-labelledby="ngu-phap">
        <ShelfHeading id="ngu-phap" href="/ngu-phap/sach/">
          <UiText id="grammarSeries" />
        </ShelfHeading>
        <p className="mt-[0.4rem] mb-[0.9rem] text-ink-muted">
          <UiText id="grammarIntro" />
        </p>
        <GrammarShelf />
      </section>
    </PageContainer>
  );
}
