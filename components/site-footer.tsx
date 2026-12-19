'use client';

import Link from 'next/link';
import { BrandLink } from './brand-link';
import { usePreferences } from './preferences-provider';
import { useSettingsModal } from './settings-modal';

export function SiteFooter() {
  const openSettings = useSettingsModal();
  const { t, ui, preferences } = usePreferences();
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
        { href: '/luyen-nghe/', label: t.listening },
        { href: '/thi-thu/', label: preferences.language === 'en' ? 'Practice tests' : 'Thi thử' },
        {
          href: '/luyen-viet/',
          label: preferences.language === 'en' ? 'Writing practice' : 'Luyện viết',
        },
        {
          href: '/bang-xep-hang/',
          label: preferences.language === 'en' ? 'Leaderboard' : 'Bảng xếp hạng',
        },
      ],
    },
    {
      title: t.account,
      links: [
        { href: '/nang-cap/', label: preferences.language === 'en' ? 'Membership' : 'Hội viên' },
        { href: '/tai-khoan/', label: ui('manageAccount') },
        { href: '/cai-dat/', label: t.settings },
      ],
    },
  ];

  const linkClass =
    'inline-block py-[0.18rem] text-ink-muted no-underline hover:text-link hover:underline hover:underline-offset-[0.18em] focus-visible:text-link focus-visible:underline focus-visible:underline-offset-[0.18em]';

  return (
    <>
      {/* Absorb spare height in the main flex column without changing the footer gap. */}
      <div aria-hidden="true" className="mt-auto" />
      <footer
        role="contentinfo"
        className="winter-snow-cap-edge @container mx-[calc(-1*var(--app-main-inset))] -mb-[var(--app-main-inset)] mt-[var(--home-gap,clamp(1.8rem,3.6vw,3.25rem))] border-t border-edge bg-[color-mix(in_srgb,var(--app-surface)_80%,var(--app-paper))]"
      >
        <div className="grid gap-x-[clamp(1rem,3vw,2.5rem)] gap-y-6 px-[var(--app-main-inset)] py-[clamp(1.25rem,3.5vw,2rem)] @[25rem]:grid-cols-2 @[46rem]:grid-cols-[minmax(0,1.55fr)_repeat(3,minmax(0,1fr))]">
          <div>
            <BrandLink compact />
            <p className="mt-[0.55rem] mb-0 max-w-[24rem] text-ink-muted">
              {ui('footerDescription')}
            </p>
          </div>
          {footerGroups.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2 className="m-0 mb-[0.45rem] text-[1.05rem] font-bold">{title}</h2>
              <ul className="m-0 grid list-none gap-[0.15rem] p-0">
                {links.map(({ href, label }) => (
                  <li key={href}>
                    {href === '/cai-dat/' ? (
                      <button
                        type="button"
                        onClick={openSettings}
                        className="border-0 bg-transparent p-0 text-left font-inherit text-ink-muted hover:text-link hover:underline hover:underline-offset-[0.18em] focus-visible:text-link focus-visible:underline focus-visible:underline-offset-[0.18em]"
                      >
                        {t.settings}
                      </button>
                    ) : (
                      <Link href={href} className={linkClass}>
                        {label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="m-0 border-t border-line px-[var(--app-main-inset)] py-[0.7rem] text-ui text-ink-muted">
          © {new Date().getUTCFullYear()} TomTOEIC
        </p>
      </footer>
    </>
  );
}
