import { CourseProgress, TopicList } from '../../components/topic-list';
import { SectionHeading } from '../../components/ui/section-heading';

export default function Roadmap() {
  return (
    <>
      <header className="mb-5 border-b-2 border-edge pb-[1.15rem]">
        <h1 className="m-0 mb-1.5 font-ui text-[clamp(1.75rem,3vw,2rem)] font-bold leading-[1.2] tracking-[-0.025em]">
          Lộ trình học
        </h1>
        <p className="m-0 max-w-[58ch] text-ink-muted">
          Bắt đầu từ những tình huống công việc thường gặp. Mỗi chủ đề gồm thẻ từ vựng và bài trắc nghiệm ngắn.
        </p>
      </header>
      <section aria-labelledby="chu-de">
        <SectionHeading id="chu-de" action={<CourseProgress />}>
          Chủ đề học
        </SectionHeading>
        <TopicList />
      </section>
    </>
  );
}
