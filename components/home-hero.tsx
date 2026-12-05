'use client';

import { Coffee } from 'lucide-react';
import Image from 'next/image';
import { usePreferences } from './preferences-provider';

export function HomeHero({ donationQr }: { donationQr: string | null }) {
  const { ui } = usePreferences();
  return <header className="home-hero" aria-labelledby="home-title">
    <div className="home-hero-copy">
      <h1 id="home-title">{ui('learnWith')} <span>{ui('tomAndJerry')}</span></h1>
      <p>{ui('homeDescription')}</p>
      <p className="home-hero-coffee" lang="en"><Coffee size={17} aria-hidden="true" />Buy me a coffee</p>
    </div>
    <div className="home-hero-side">
      <aside className="home-donation" aria-labelledby="home-donation-title">
        <h2 id="home-donation-title">{ui('donateTitle')}</h2>
        {donationQr && <Image className="home-donation-qr" src={donationQr} alt={ui('donateQr')} width={160} height={160} unoptimized />}
        <p>{ui(donationQr ? 'donateScan' : 'donatePending')}</p>
      </aside>
      <div className="home-hero-art">
        <Image src="/brand/tom-toeic-hero-stylized.webp" alt="" width={660} height={660} preload unoptimized />
      </div>
    </div>
  </header>;
}
