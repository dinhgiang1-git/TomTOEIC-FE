'use client';

import Link from 'next/link';
import { BrandLink } from './brand-link';
import { useSettingsModal } from './settings-modal';
import { usePreferences } from './preferences-provider';

export function SiteFooter() {
  const openSettings = useSettingsModal();
  const { t, ui } = usePreferences();
  const footerGroups = [
    {
      title: ui('studyByLevel'),
      links: [
        { href: '/lo-trinh/', label: t.roadmap },
        { href: '/#bo-toeic', label: ui('vocabularyBook', { name: 'TOEIC' }) },
        { href: '/#bo-ielts', label: ui('vocabularyBook', { name: 'IELTS' }) },
        { href: '/ngu-phap/', label: ui('grammarNotebook') },
      ],
    },
    {
      title: ui('practice'),
      links: [
        { href: '/on-tap/', label: ui('reviewWords') },
        { href: '/luyen-nghe/', label: t.listening },
        { href: '/tu-hom-nay/', label: t.daily },
        { href: '/tai-lieu/', label: t.library },
      ],
    },
    {
      title: t.account,
      links: [
        { href: '/tai-khoan/', label: ui('manageAccount') },
        { href: '/cai-dat/', label: t.settings },
      ],
    },
  ];
  return <footer className="site-footer" role="contentinfo">
    <div className="site-footer-grid">
      <div className="site-footer-brand">
        <BrandLink />
        <p>{ui('footerDescription')}</p>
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
