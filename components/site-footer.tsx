'use client';

import Link from 'next/link';
import { BrandLink } from './brand-link';
import { useSettingsModal } from './settings-modal';
import { usePreferences } from './preferences-provider';

const footerGroups = [
  {
    title: 'Học theo cấp độ',
    links: [
      { href: '/lo-trinh/', label: 'Lộ trình học' },
      { href: '/#bo-toeic', label: 'Từ vựng TOEIC' },
      { href: '/#bo-ielts', label: 'Từ vựng IELTS' },
      { href: '/ngu-phap/', label: 'Sổ tay ngữ pháp' },
    ],
  },
  {
    title: 'Luyện tập',
    links: [
      { href: '/on-tap/', label: 'Ôn tập từ vựng' },
      { href: '/luyen-nghe/', label: 'Shadowing & Dictation' },
      { href: '/tu-hom-nay/', label: 'Từ hôm nay' },
      { href: '/tai-lieu/', label: 'Thư viện tài liệu' },
    ],
  },
  {
    title: 'Tài khoản',
    links: [
      { href: '/tai-khoan/', label: 'Quản lý tài khoản' },
      { href: '/cai-dat/', label: 'Cài đặt' },
    ],
  },
];

export function SiteFooter() {
  const openSettings = useSettingsModal();
  const { t } = usePreferences();
  return <footer className="site-footer" role="contentinfo">
    <div className="site-footer-grid">
      <div className="site-footer-brand">
        <BrandLink />
        <p>Sổ tay tiếng Anh để lưu từ mới, nghe phát âm và ôn luyện theo cấp độ.</p>
      </div>
      {footerGroups.map(({ title, links }) => <nav key={title} aria-label={title}>
        <h2>{title}</h2>
        <ul>
          {links.map(({ href, label }) => <li key={href}>{href === '/cai-dat/' ? <button className="footer-settings" type="button" onClick={openSettings}>{t.settings}</button> : <Link href={href}>{label}</Link>}</li>)}
        </ul>
      </nav>)}
    </div>
    <p className="site-footer-copyright">© {new Date().getUTCFullYear()} TomTOEIC</p>
  </footer>;
}
