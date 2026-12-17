'use client';

import type { ReactNode } from 'react';
import { PanelSkeleton } from './ui/loading-skeleton';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';

export function ApiFeedback({
  error,
  retry,
  loading,
}: {
  error?: Error;
  retry?: () => void;
  loading?: ReactNode;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  if (!error) return loading ?? <PanelSkeleton label={en ? 'Loading…' : 'Đang tải…'} />;
  return (
    <div
      className="my-4 flex flex-wrap items-center gap-3 rounded-control border border-line bg-surface p-4"
      role="alert"
    >
      <p className="m-0">
        {en
          ? 'Unable to load data. Please check your connection and try again.'
          : 'Chưa tải được dữ liệu. Hãy kiểm tra kết nối và thử lại.'}
      </p>
      {error && retry && (
        <Button size="sm" onClick={retry}>
          {en ? 'Try again' : 'Thử lại'}
        </Button>
      )}
    </div>
  );
}
