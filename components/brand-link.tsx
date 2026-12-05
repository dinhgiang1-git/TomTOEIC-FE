'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePreferences } from './preferences-provider';

export function BrandLink() {
  const { t } = usePreferences();
  return <Link href="/" className="brand-wordmark" aria-label={`TomTOEIC, ${t.home}`}>
    <Image src="/brand/tom-toeic-avatar-stylized.webp" alt="" width={44} height={44} unoptimized />
    <span>Tom<span className="brand-accent">TOEIC</span></span>
  </Link>;
}
