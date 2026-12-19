'use client';

import { HomeIcon } from './ui/page-icons';
import { Coffee } from 'lucide-react';
import Image from 'next/image';
import { usePreferences } from './preferences-provider';

export function HomeHero({ donationQr }: { donationQr: string | null }) {
  const { ui } = usePreferences();
  return (
    <header
      aria-labelledby="home-title"
      className="grid grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)] items-center gap-[clamp(0.45rem,3vw,2rem)] pt-[clamp(0.5rem,1.5vw,1rem)] pb-[0.2rem] max-[950px]:grid-cols-[minmax(0,1fr)] max-[950px]:gap-4"
    >
      <div>
        <h1
          id="home-title"
          className="flex items-center gap-2.5 m-0 text-[clamp(1.65rem,2.5vw,2.35rem)] leading-[1.14] tracking-[-0.025em] max-[650px]:text-[clamp(1.5rem,4.75vw,2rem)]"
        >
          <HomeIcon />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {ui('learnWith')} <span className="hero-highlight">{ui('tomAndJerry')}</span>
          </span>
        </h1>
        <p className="mt-[0.65rem] mb-0 max-w-[48ch] text-ink-muted">{ui('homeDescription')}</p>
        <p
          className="mt-[0.9rem] mb-0 flex items-center gap-[0.4rem] text-ui font-bold text-link"
          lang="en"
        >
          <Coffee size={17} aria-hidden="true" />
          Buy me a coffee
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] items-center gap-[clamp(0.5rem,1.5vw,1.25rem)] max-[950px]:w-[min(100%,24rem)]">
        <aside
          aria-labelledby="home-donation-title"
          className="winter-snow-cap-sm grid justify-items-center gap-[0.35rem] rounded-[0.85rem] bg-[color-mix(in_srgb,hsl(var(--accent))_42%,transparent)] px-[0.65rem] py-[0.8rem] text-center"
        >
          <h2 id="home-donation-title" className="m-0 text-[0.9375rem] font-bold">
            {ui('donateTitle')}
          </h2>
          {donationQr && (
            <Image
              className="h-auto w-[min(100%,8.75rem)] justify-self-center rounded-[0.35rem] bg-white p-[0.35rem]"
              src={donationQr}
              alt={ui('donateQr')}
              width={160}
              height={160}
              unoptimized
            />
          )}
          <p className="m-0 text-ui leading-[1.35] text-ink-muted">
            {ui(donationQr ? 'donateScan' : 'donatePending')}
          </p>
        </aside>
        <div className="hero-art grid min-w-0 place-items-center p-[0.35rem] max-[650px]:p-[0.3rem] max-[365px]:p-[0.35rem]">
          <Image
            src="/brand/tom-toeic-hero-stylized.webp"
            alt=""
            width={660}
            height={660}
            preload
            unoptimized
          />
        </div>
      </div>
    </header>
  );
}
