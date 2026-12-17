import { topics, type Topic, type Word } from './content';
import { sampleDetails } from './sample-word-details';

// Sample vocabulary is shared across books until each level has its own content.
const samples = [
  [
    'people',
    'Con người',
    'People',
    [
      ['neighbor', 'hàng xóm'],
      ['guest', 'khách'],
      ['friend', 'bạn bè'],
    ],
  ],
  [
    'hobbies',
    'Sở thích và cảm xúc',
    'Hobbies and feelings',
    [
      ['hobby', 'sở thích'],
      ['guitar', 'đàn ghi-ta'],
      ['joy', 'niềm vui'],
    ],
  ],
  [
    'market',
    'Mua sắm và tiền bạc',
    'Shopping and money',
    [
      ['price', 'giá'],
      ['receipt', 'biên lai'],
      ['cash', 'tiền mặt'],
    ],
  ],
  [
    'health',
    'Cơ thể và sức khỏe',
    'Health and the body',
    [
      ['doctor', 'bác sĩ'],
      ['heart', 'trái tim'],
      ['exercise', 'bài tập thể dục'],
    ],
  ],
  [
    'travel',
    'Du lịch và địa điểm',
    'Travel and places',
    [
      ['ticket', 'vé'],
      ['luggage', 'hành lý'],
      ['station', 'nhà ga'],
    ],
  ],
  [
    'food',
    'Đồ ăn và thức uống',
    'Food and drink',
    [
      ['bread', 'bánh mì'],
      ['coffee', 'cà phê'],
      ['meal', 'bữa ăn'],
    ],
  ],
  [
    'daily-life',
    'Sinh hoạt thường ngày',
    'Daily life',
    [
      ['errand', 'việc vặt'],
      ['routine', 'thói quen hằng ngày'],
      ['appointment', 'cuộc hẹn'],
    ],
  ],
  [
    'home',
    'Gia đình và nhà cửa',
    'Family and home',
    [
      ['kitchen', 'nhà bếp'],
      ['parent', 'cha hoặc mẹ'],
      ['bedroom', 'phòng ngủ'],
    ],
  ],
  [
    'technology',
    'Giao tiếp và công nghệ',
    'Communication and technology',
    [
      ['message', 'tin nhắn'],
      ['screen', 'màn hình'],
      ['keyboard', 'bàn phím'],
    ],
  ],
  [
    'language',
    'Ngôn ngữ và ngữ pháp',
    'Language and grammar',
    [
      ['sentence', 'câu'],
      ['verb', 'động từ'],
      ['question', 'câu hỏi'],
    ],
  ],
  [
    'objects',
    'Đồ vật và dụng cụ',
    'Objects and tools',
    [
      ['hammer', 'cái búa'],
      ['shelf', 'cái kệ'],
      ['ruler', 'thước kẻ'],
    ],
  ],
  [
    'nature',
    'Thiên nhiên và động vật',
    'Nature and animals',
    [
      ['river', 'dòng sông'],
      ['sheep', 'con cừu'],
      ['meadow', 'đồng cỏ'],
    ],
  ],
  [
    'time',
    'Thời gian và lịch trình',
    'Time and schedules',
    [
      ['clock', 'đồng hồ'],
      ['schedule', 'lịch trình'],
      ['minute', 'phút'],
    ],
  ],
  [
    'clothes',
    'Quần áo và màu sắc',
    'Clothes and colours',
    [
      ['jacket', 'áo khoác'],
      ['scarf', 'khăn quàng'],
      ['shade', 'sắc độ'],
    ],
  ],
  [
    'school',
    'Trường lớp và học tập',
    'School and study',
    [
      ['lesson', 'bài học'],
      ['notebook', 'sổ tay'],
      ['classmate', 'bạn cùng lớp'],
    ],
  ],
] as const;

function sampleWord([term, meaning]: readonly [string, string]): Word {
  return { term, meaning, part: 'danh từ', ...sampleDetails(term) };
}

const office = topics.find(topic => topic.slug === 'van-phong');
const demoTopics: Topic[] = samples.map(([slug, title, englishTitle, entries]) => ({
  slug,
  title,
  description: '',
  en: { title: englishTitle, description: '' },
  level: '',
  icon: 'briefcase',
  color: '',
  words: entries.map(sampleWord),
  source: { type: 'original', url: null, rights: 'TomTOEIC' },
}));

export function bookTopics(bookSlug: string) {
  const published = topics.filter(topic => topic.level === bookSlug);
  const officeSample = office ? [office] : [];
  const samplesForBook = bookSlug.startsWith('ielts-')
    ? [...demoTopics, ...officeSample]
    : [...officeSample, ...demoTopics];
  const previews = samplesForBook.filter(
    topic => !published.some(item => item.slug === topic.slug)
  );

  return [
    ...published.map(topic => ({ route: topic.slug, topic, cover: 'office' })),
    ...previews.map(topic => ({
      route: topic.slug,
      topic: { ...topic, slug: `${bookSlug}--${topic.slug}`, level: bookSlug },
      cover: topic === office ? 'office' : topic.slug,
    })),
  ];
}
