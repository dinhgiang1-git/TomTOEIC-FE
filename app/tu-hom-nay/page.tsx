import Link from 'next/link';
import { DailyWord } from '../../components/daily-word';
import { PageContainer } from '../../components/ui/page-container';
import { topics } from '../../lib/content';

export default function DailyWordPage() {
  const sample = topics[0];
  return (
    <PageContainer variant="reading" className="grid gap-[0.85rem]">
      <header className="mb-5 border-b-2 border-edge pb-[1.15rem]">
        <h1 className="m-0 mb-1.5 font-ui text-[clamp(1.75rem,3vw,2rem)] font-bold leading-[1.2] tracking-[-0.025em]">
          Từ hôm nay
        </h1>
        <p className="m-0 max-w-[58ch] text-ink-muted">Thẻ đọc nhanh trong trình duyệt, lấy từ bộ Văn phòng.</p>
      </header>
      <DailyWord words={sample.words} />
      <Link
        className="inline-flex items-center gap-[0.4rem] justify-self-start text-ui text-link underline underline-offset-[0.2em]"
        href={`/bai-hoc/${sample.slug}/`}
      >
        Mở bộ Văn phòng
      </Link>
    </PageContainer>
  );
}
