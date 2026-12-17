import type { WorkplaceIndustry } from '../../lib/workplace-api';

export const industries: Array<WorkplaceIndustry | 'ALL'> = [
  'ALL',
  'IT',
  'FINANCE',
  'MARKETING',
  'LOGISTICS',
  'INTERVIEW',
  'MEETING',
];

export const avatarToneByIndustry: Record<WorkplaceIndustry, string> = {
  IT: 'bg-[light-dark(#e3ecff,#23304d)] text-[light-dark(#2447a6,#9ec0ff)] border-[light-dark(#c2d6ff,#334873)]',
  FINANCE:
    'bg-[light-dark(#e3f5ea,#1c3b2c)] text-[light-dark(#15643c,#82dca8)] border-[light-dark(#b7e4c9,#2b5a42)]',
  MARKETING:
    'bg-[light-dark(#f2ecfe,#31254d)] text-[light-dark(#5c3d99,#cbb8ff)] border-[light-dark(#d8cafc,#493873)]',
  LOGISTICS:
    'bg-[light-dark(#fef4d6,#423316)] text-[light-dark(#925d0c,#f6d57a)] border-[light-dark(#f5dfa0,#664f22)]',
  INTERVIEW:
    'bg-[light-dark(#fdebf1,#472231)] text-[light-dark(#9d2852,#f5a3be)] border-[light-dark(#f6cad8,#6b3349)]',
  MEETING:
    'bg-[light-dark(#e6f4f7,#1c3840)] text-[light-dark(#146070,#86d5e6)] border-[light-dark(#bfe2ea,#2c5661)]',
};

export function initialsFor(role: string): string {
  const words = role
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 0 && !['of', 'and', 'the', 'at'].includes(w.toLowerCase()));
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return 'AI';
}

export function scoreToneClass(score: number): string {
  if (score >= 80) {
    return 'border-[var(--app-answer-correct-edge)]/45 bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]';
  }
  if (score >= 60) {
    return 'border-link/35 bg-accent/50 text-link';
  }
  return 'border-[hsl(var(--warning-border))] bg-[hsl(var(--warning-bg))] text-[hsl(var(--warning-text))]';
}

export function formatTurnTime(iso: string, en: boolean): string {
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));
}
