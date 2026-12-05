import Image from 'next/image';
import Link from 'next/link';

export function BrandLink() {
  return <Link href="/" className="brand-wordmark" aria-label="TomTOEIC, trang chủ">
    <Image src="/brand/tom-toeic-avatar-stylized.webp" alt="" width={44} height={44} unoptimized />
    <span>Tom<span className="brand-accent">TOEIC</span></span>
  </Link>;
}
