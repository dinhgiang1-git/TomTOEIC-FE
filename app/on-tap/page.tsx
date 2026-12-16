'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LegacyReviewPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/lo-trinh/');
  }, [router]);
  return null;
}
