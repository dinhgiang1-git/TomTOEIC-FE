'use client';

import { BriefcaseBusiness, CalendarDays, Check, ChevronRight, Mail } from 'lucide-react';
import Link from 'next/link';
import { topicCopy, topics, type Topic } from '../lib/content';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';
import { ReturnHighlight } from './return-highlight';
import { useProgress } from './progress-provider';

const icons = { briefcase: BriefcaseBusiness, calendar: CalendarDays, mail: Mail };

export function TopicList({ items = topics }: { items?: Topic[] }) {
  const { ui, preferences } = usePreferences();
  const { progress } = useProgress();
  return (
    <ReturnHighlight as="ul" scope="topics" className="m-0 grid list-none gap-3 p-0">
      {items.map(topic => {
        const { title, description } = topicCopy(topic, preferences.language);
        const Icon = icons[topic.icon as keyof typeof icons];
        const lesson = progress.lessons[topic.slug]?.value;
        return (
          <li key={topic.slug}>
            <Link
              href={`/bai-hoc/${topic.slug}/`}
              data-return-card={topic.slug}
              className="return-highlight-card press-effect sketch-surface grid min-h-[6.2rem] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[0.8rem] rounded-control border-2 border-edge bg-surface px-[0.95rem] py-[0.8rem] shadow-card no-underline hover:bg-surface-muted"
            >
              <span className="grid h-[3.1rem] w-[3.1rem] place-items-center rounded-control border-2 border-edge bg-accent text-accent-ink">
                <Icon size={24} aria-hidden="true" />
              </span>
              <span className="grid gap-[0.1rem]">
                <strong className="font-ui text-[1.34rem] font-normal leading-[1.13]">{title}</strong>
                <span className="text-ui text-ink-muted">{description}</span>
                <span className="flex flex-wrap items-center gap-x-[0.7rem] gap-y-[0.3rem] text-ui text-ink-muted">
                  <span>{ui(topic.words.length === 1 ? 'wordCountOne' : 'wordCount', { count: topic.words.length })}</span>
                  {lesson?.completed ? (
                    <span className="flex items-center gap-[0.3rem] text-success">
                      <Check size={16} aria-hidden="true" /> {ui('completed')}
                    </span>
                  ) : (
                    lesson && (
                      <span className={cx('flex items-center gap-[0.3rem] text-link')}>
                        {ui('inProgress')}
                      </span>
                    )
                  )}
                </span>
              </span>
              <ChevronRight size={19} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ReturnHighlight>
  );
}

export function CourseProgress() {
  const { ui } = usePreferences();
  const { progress } = useProgress();
  const count = topics.filter(topic => progress.lessons[topic.slug]?.value.completed).length;
  return <span className="text-base font-semibold text-link">{ui('topicsCompleted', { count, total: topics.length })}</span>;
}
