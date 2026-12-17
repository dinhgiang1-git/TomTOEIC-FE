import type { Metadata } from 'next';
import { LearningRoadmap } from '../../components/learning-roadmap';

export const metadata: Metadata = {
  title: 'Lộ trình học TOEIC — TomTOEIC',
  description:
    'Lộ trình luyện thi TOEIC từng bước từ cơ bản đến nâng cao với bài học từ vựng, ngữ pháp và luyện nghe.',
};

export default function Roadmap() {
  return <LearningRoadmap />;
}
