import type { AuthUser } from '../lib/auth';

const labels = {
  OWNER: ['Chủ ứng dụng', 'Owner'],
  ADMIN: ['Quản trị viên', 'Admin'],
  EDITOR: ['Biên tập viên', 'Editor'],
  SUPPORT: ['Hỗ trợ', 'Support'],
  USER: ['Học viên', 'Learner'],
};
export function roleLabel(role: AuthUser['role'], en: boolean) {
  return labels[role][en ? 1 : 0];
}

const badges = {
  OWNER: {
    tone: 'bg-[#ffebbc] text-[#633c13]',
    icon: (
      <>
        <path fill="#ffad35" d="M3 8l7 5 6-10 6 10 7-5-4 16H7Z" />
        <path fill="#ffe578" stroke="none" d="M6 12l5 4 5-10 5 10 5-4-2 8H8Z" />
        <path fill="#ff5266" d="M16 12l4 5-4 5-4-5Z" />
        <rect x="6" y="22" width="20" height="5" rx="2" fill="#ffdf67" />
        <g fill="#fff295">
          <circle cx="3.5" cy="8" r="2" />
          <circle cx="16" cy="4" r="2" />
          <circle cx="28.5" cy="8" r="2" />
        </g>
      </>
    ),
  },
  ADMIN: {
    tone: 'bg-[#dce7ff] text-[#244478]',
    icon: (
      <>
        <path fill="#5085ed" d="M16 2Q22 6 28 6v9q0 9-12 15Q4 24 4 15V6Q10 6 16 2Z" />
        <path fill="#99d9ff" stroke="none" d="M16 5v22Q7 22 7 15V9Z" />
        <path fill="#ffeb80" d="M16 7l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1Z" strokeWidth="1.8" />
      </>
    ),
  },
  EDITOR: {
    tone: 'bg-[#e9dfff] text-[#513877]',
    icon: (
      <>
        <rect x="4" y="5" width="21" height="24" rx="3" fill="#ac7bef" />
        <path fill="#fff9eb" d="M9 5h14v19H9Z" />
        <path d="M12 10h6m-6 5h3" stroke="#7855bd" />
        <path fill="#ffc747" d="M14 23l1-6L26 3q1-2 3 0l1 1q2 1 0 3L19 21Z" />
        <path d="M24 6l4 3M15 17l4 4" />
      </>
    ),
  },
  SUPPORT: {
    tone: 'bg-[#d0f1e6] text-[#185440]',
    icon: (
      <>
        <path d="M5 17V8L4 3l7 3q5-2 10 0l7-3-1 5v9" fill="#47cdb4" />
        <path d="M7 18v-2a9 9 0 0 1 18 0v2" fill="#d0f1e6" />
        <rect x="2" y="13" width="8" height="12" rx="3" fill="#49e0c3" />
        <rect x="22" y="13" width="8" height="12" rx="3" fill="#49e0c3" />
        <path d="M26 25q0 3-7 3" />
        <rect x="13" y="25" width="7" height="5" rx="2.5" fill="#ffba62" />
      </>
    ),
  },
};

export function RoleBadge({ role, en }: { role: AuthUser['role']; en: boolean }) {
  if (role === 'USER') return null;
  const { icon, tone } = badges[role];
  return (
    <span
      className={
        'inline-flex items-center gap-1 rounded-lg border border-black/20 px-1.5 py-0.5 text-[13px] font-bold leading-tight whitespace-nowrap ' +
        tone
      }
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 32 32"
        fill="none"
        stroke="#29203c"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0"
        aria-hidden="true"
      >
        {icon}
      </svg>
      {roleLabel(role, en)}
    </span>
  );
}
