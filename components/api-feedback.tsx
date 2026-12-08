'use client';

import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';

export function ApiFeedback({ error, retry }: { error?: Error; retry?: () => void }) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  return <div className="my-4 flex flex-wrap items-center gap-3 rounded-control border border-line bg-surface p-4" role={error ? 'alert' : 'status'}>
    <p className="m-0">{error ? (en ? 'Unable to load data. Please check your connection and try again.' : 'Chưa tải được dữ liệu. Hãy kiểm tra kết nối và thử lại.') : (en ? 'Loading…' : 'Đang tải…')}</p>
    {error && retry && <Button size="sm" onClick={retry}>{en ? 'Try again' : 'Thử lại'}</Button>}
  </div>;
}
