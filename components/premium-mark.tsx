import { Crown } from 'lucide-react';

export function PremiumMark() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[light-dark(#fff3d5,#504334)] px-2 py-0.5 text-[0.72rem] leading-4 font-semibold text-[light-dark(#805005,#ffdc8b)]">
      <Crown
        aria-hidden="true"
        size={14}
        strokeWidth={1.8}
        fill="currentColor"
        fillOpacity={0.18}
      />
      Premium
    </span>
  );
}
