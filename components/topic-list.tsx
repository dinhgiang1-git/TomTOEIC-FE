'use client';

import { BriefcaseBusiness, CalendarDays, Check, ChevronRight, Mail } from 'lucide-react';
import Link from 'next/link';
import { topicCopy, topics, type Topic } from '../lib/content';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';

const icons = { briefcase: BriefcaseBusiness, calendar: CalendarDays, mail: Mail };

export function TopicList({ items = topics }: { items?: Topic[] }) {
  const { ui, preferences } = usePreferences();
  const { progress } = useProgress();
  return (
    <ul className="topic-list">
      {items.map(topic => {
        const { title, description } = topicCopy(topic, preferences.language);
        const Icon = icons[topic.icon as keyof typeof icons];
        const lesson = progress.lessons[topic.slug]?.value;
        return (
          <li key={topic.slug}>
            <Link className="topic-row" href={`/bai-hoc/${topic.slug}/`}>
              <span className="topic-icon"><Icon size={24} aria-hidden="true" /></span>
              <span className="topic-text">
                <strong>{title}</strong>
                <span>{description}</span>
                <span className="topic-details">
                  <span>{ui(topic.words.length === 1 ? 'wordCountOne' : 'wordCount', { count: topic.words.length })}</span>
                  {lesson?.completed ? <span className="topic-status"><Check size={16} aria-hidden="true" /> {ui('completed')}</span> :
                    lesson && <span className="topic-status ongoing">{ui('inProgress')}</span>}
                </span>
              </span>
              <ChevronRight size={19} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function CourseProgress() {
  const { ui } = usePreferences();
  const { progress } = useProgress();
  const count = topics.filter(topic => progress.lessons[topic.slug]?.value.completed).length;
  return <span className="course-progress">{ui('topicsCompleted', { count, total: topics.length })}</span>;
}
