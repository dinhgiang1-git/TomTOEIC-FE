import { Coffee } from 'lucide-react';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { GrammarShelf } from '../components/grammar-shelf';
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
        <header className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <h1 id="home-title">Học tiếng Anh cùng <span>Tom và Jerry</span></h1>
            <p>Lưu từ mới, nghe cách đọc và luyện lại bằng thẻ lật, trắc nghiệm, gõ từ hoặc điền câu.</p>
            <p className="home-hero-coffee" lang="en"><Coffee size={17} aria-hidden="true" />Buy me a coffee</p>
          </div>
          <div className="home-hero-side">
            <aside className="home-donation" aria-labelledby="home-donation-title">
              <h2 id="home-donation-title">Ủng hộ TomTOEIC</h2>
              {hasDonationQr ? <>
                <Image className="home-donation-qr" src={donationQr} alt="Mã QR ủng hộ TomTOEIC" width={160} height={160} unoptimized />
                <p>Quét mã để góp phần duy trì TomTOEIC.</p>
              </> : <p>Mã QR ủng hộ sẽ được cập nhật.</p>}
            </aside>
            <div className="home-hero-art">
              <Image src="/brand/tom-toeic-hero-stylized.webp" alt="" width={660} height={660} preload unoptimized />
            </div>
          </div>
        </header>

        <section aria-labelledby="chu-de">
          <ShelfHeading id="chu-de" href="/tu-vung/">Sổ tay từ vựng</ShelfHeading>
          <p className="home-section-copy">Chọn bộ từ theo trình độ để xem các bài học.</p>
          <VocabularyShelf />
        </section>

        <section aria-labelledby="ngu-phap">
          <ShelfHeading id="ngu-phap" href="/ngu-phap/sach/">Sổ tay ngữ pháp</ShelfHeading>
          <p className="home-section-copy">Chọn cấp độ để xem bài ngữ pháp và luyện dịch câu.</p>
          <GrammarShelf />
        </section>
      </div>
    </>
  );
}
