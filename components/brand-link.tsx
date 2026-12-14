'use client';

import Image from 'next/image';
import Link from 'next/link';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';

export function BrandLink({ compact = false }: { compact?: boolean }) {
  const { t } = usePreferences();
  return (
    <Link
      href="/"
      aria-label={`TomTOEIC, ${t.home}`}
      className={cx(
        'brand-link inline-flex w-fit items-center gap-[0.53rem] whitespace-nowrap rounded-[0.35rem] font-ui font-bold leading-none tracking-[-0.035em] text-ink no-underline',
        compact ? 'text-2xl' : 'text-[1.72rem] max-[540px]:text-[1.45rem]',
      )}
    >
      <Image
        src="/brand/tom-toeic-avatar-stylized.webp"
        alt=""
        width={44}
        height={44}
        unoptimized
        className={cx(
          'flex-none bg-[radial-gradient(closest-side,light-dark(#dce9f2,#40566b)_18%,transparent)]',
          compact ? 'h-auto w-9' : 'max-[540px]:h-auto max-[540px]:w-[2.1rem]',
        )}
      />
      <span>
        Tom<span className="text-[light-dark(#466d88,#abc9e5)]">TOEIC</span>
      </span>
    </Link>
  );
}
