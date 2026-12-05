'use client';

import { BriefcaseBusiness, CalendarDays, Check, ChevronRight, Mail } from 'lucide-react';
import Link from 'next/link';
import { topics, type Topic } from '../lib/content';
import { useProgress } from './progress-provider';

const icons = { briefcase: BriefcaseBusiness, calendar: CalendarDays, mail: Mail };

export function TopicList({ items = topics }: { items?: Topic[] }) {
  const { progress } = useProgress();
  return (
    <ul className="topic-list">
      {items.map(topic => {
        const Icon = icons[topic.icon as keyof typeof icons];
        const lesson = progress.lessons[topic.slug]?.value;
        return (
          <li key={topic.slug}>
            <Link className="topic-row" href={`/bai-hoc/${topic.slug}/`}>
              <span className="topic-icon"><Icon size={24} aria-hidden="true" /></span>
              <span className="topic-text">
                <strong>{topic.title}</strong>
                <span>{topic.description}</span>
                <span className="topic-details">
                  <span>{topic.words.length} từ vựng</span>
                  {lesson?.completed ? <span className="topic-status"><Check size={16} aria-hidden="true" /> Đã hoàn thành</span> :
                    lesson && <span className="topic-status ongoing">Đang học</span>}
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
  const { progress } = useProgress();
  const count = topics.filter(topic => progress.lessons[topic.slug]?.value.completed).length;
  return <span className="course-progress">{count}/{topics.length} chủ đề đã hoàn thành</span>;
}
