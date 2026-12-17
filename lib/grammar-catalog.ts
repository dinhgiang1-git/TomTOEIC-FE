export type GrammarLessonPreview = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  patternCount: number;
};

// Catalog metadata for the A1 UI preview. Detailed grammar content has no API yet.
export const grammarA1Lessons: GrammarLessonPreview[] = [
  {
    slug: 'to-be',
    title: "Động từ to be: am, is, are, isn't, aren't",
    category: 'Động từ be và have got',
    summary:
      'I am · he / she / it is · you / we / they are · S + be + N / Adj / nơi chốn · am not · is not → isn’t · are not → aren’t',
    patternCount: 8,
  },
  {
    slug: 'to-be-questions',
    title: 'Câu hỏi với to be: Are you…? Is she…?',
    category: 'Động từ be và have got',
    summary:
      'Am / Is / Are + S + …? · Yes, S + am / is / are · No, S + am not / isn’t / aren’t · Is / Are + tên riêng / danh từ + …?',
    patternCount: 4,
  },
  {
    slug: 'plural-nouns',
    title: 'Danh từ số nhiều: books, boxes, children',
    category: 'Danh từ và cụm danh từ',
    summary:
      'N + -s / -es · phụ âm + y → -ies · man → men · child → children · person → people · foot → feet · Danh từ số nhiều + are',
    patternCount: 5,
  },
  {
    slug: 'articles',
    title: 'Mạo từ: a, an, the',
    category: 'Mạo từ và từ chỉ định',
    summary:
      'a + phụ âm · an + nguyên âm (an egg, an hour) · S + be + a / an + nghề nghiệp · a / an (lần đầu) → the (đã biết) · the sun · the only + N',
    patternCount: 4,
  },
  {
    slug: 'demonstratives',
    title: 'Này, kia: this, that, these, those',
    category: 'Mạo từ và từ chỉ định',
    summary:
      'this / that + N số ít hoặc không đếm được · these / those + N số nhiều · this / that + is · these / those + are',
    patternCount: 4,
  },
  {
    slug: 'adjectives',
    title: 'Tính từ tả người, vật: a big house, it is big',
    category: 'Tính từ',
    summary:
      '(a / an / the) + Adj + N · S + am / is / are + Adj · a big N → two big Ns · be + very + Adj · a very + Adj + N',
    patternCount: 4,
  },
  {
    slug: 'possessives',
    title: "Nói của ai: my, your, Tom's, my parents' house",
    category: 'Đại từ',
    summary:
      'my · your · his · her · its · our · their + (Adj) + N · Tom → his + N · Anna → her + N · N + ’s + N · N số nhiều có -s + ’ · the + N + of + the + N',
    patternCount: 7,
  },
  {
    slug: 'place-prepositions',
    title: 'Giới từ chỉ nơi chốn: in, on, at, next to',
    category: 'Giới từ',
    summary:
      'in + không gian bên trong · on + bề mặt · at + một điểm · at home / at school / at work · under / behind / in front of / next to / between / opposite + N',
    patternCount: 4,
  },
  {
    slug: 'there-is-are',
    title: 'Nói có gì ở đâu: there is, there are',
    category: 'Chủ ngữ giả it, there',
    summary:
      'there is + N + nơi chốn · there are + N số nhiều · there isn’t / aren’t · Is there + N…? · Are there + N…? · Yes, there is / are',
    patternCount: 4,
  },
  {
    slug: 'impersonal-it',
    title: "Nói thời tiết, giờ, ngày tháng với it: It's hot, It's 8 o'clock",
    category: 'Chủ ngữ giả it, there',
    summary:
      'It’s + Adj thời tiết · It’s + số + degrees · It’s + giờ · It’s + thứ · It’s + the + số thứ tự + of + tháng · It’s + khoảng cách + from … to …',
    patternCount: 5,
  },
  {
    slug: 'time-prepositions',
    title: 'Giới từ chỉ thời gian: at, on, in',
    category: 'Giới từ',
    summary:
      'at + giờ · on + thứ / ngày · in + tháng / năm / mùa · in the morning / afternoon / evening · at night · next / last / this / every + thời gian',
    patternCount: 4,
  },
  {
    slug: 'present-simple',
    title: "Thì hiện tại đơn: I work, she doesn't work, Do you work?",
    category: 'Thì hiện tại đơn',
    summary:
      'I / you / we / they + V · he / she / it + V-s / V-es · S + don’t / doesn’t + V · Do / Does + S + V…? · Yes, S + do / does · No, S + don’t / doesn’t',
    patternCount: 9,
  },
  {
    slug: 'present-simple-uses',
    title: 'Hiện tại đơn dùng khi nào: every day, once a week',
    category: 'Thì hiện tại đơn',
    summary:
      'S + V / V-s (every day, at the weekend…) · Sự thật, điều luôn đúng · like / know / have / need / want · every + N số ít · once / twice / three times a + N',
    patternCount: 5,
  },
  {
    slug: 'frequency-adverbs',
    title: 'Trạng từ tần suất: always, usually, never',
    category: 'Trạng từ',
    summary:
      'always > usually > often > sometimes > rarely > never · S + be + Adv tần suất · S + Adv tần suất + V · How often + do / does + S + V?',
    patternCount: 4,
  },
  {
    slug: 'word-order',
    title: 'Thứ tự trong câu: I drink coffee at home',
    category: 'Mẫu câu',
    summary:
      'S + V · S + V + O · S + V + O + nơi chốn + thời gian · S + V + (O) + nơi chốn + thời gian',
    patternCount: 4,
  },
  {
    slug: 'object-pronouns',
    title: 'Đại từ làm tân ngữ: me, him, her, us, them',
    category: 'Đại từ',
    summary:
      'I → me · he → him · she → her · we → us · they → them · you, it giữ nguyên · V + me / him / her / us / them · giới từ + tân ngữ',
    patternCount: 3,
  },
  {
    slug: 'wh-questions',
    title: 'Câu hỏi với từ để hỏi: what, where, why, how',
    category: 'Câu hỏi Yes, No và từ để hỏi',
    summary:
      'what · where · when · why · who · how · từ để hỏi + am / is / are + S…? · từ để hỏi + do / does + S + V…? · What time / What colour / What kind of + N',
    patternCount: 5,
  },
  {
    slug: 'have-got',
    title: 'Nói mình có gì: have got, has got',
    category: 'Động từ be và have got',
    summary:
      'S + have got / has got + N · ’ve got · ’s got · haven’t / hasn’t got · Have / Has + S + got…? · Yes, S + have / has · No, S + haven’t / hasn’t',
    patternCount: 5,
  },
  {
    slug: 'countable-uncountable',
    title: 'Danh từ đếm được và không đếm được: an apple, some water',
    category: 'Danh từ và cụm danh từ',
    summary:
      'water · milk · bread · rice · money · information · advice · music · N không đếm được + is · a glass / cup / bottle / piece of + N · a piece of advice / information',
    patternCount: 5,
  },
  {
    slug: 'some-any-no',
    title: 'Một ít, không có: some, any, no',
    category: 'Lượng từ',
    summary:
      'There is some + N không đếm được · There are some + N số nhiều · There isn’t any / There aren’t any · Is there any…? · Are there any…? · no = not any',
    patternCount: 4,
  },
  {
    slug: 'how-much-many',
    title: 'Hỏi bao nhiêu: how old, how much, how many',
    category: 'Câu hỏi Yes, No và từ để hỏi',
    summary:
      'How old / tall / far / long + am / is / are + S? · How many + N số nhiều · How much + N không đếm được · How much + is / are + S?',
    patternCount: 4,
  },
  {
    slug: 'conjunctions',
    title: 'Nối câu: and, but, so, because',
    category: 'Liên từ và mệnh đề trạng ngữ',
    summary:
      'mệnh đề + and / but / or + mệnh đề · because + lý do · so + kết quả · Because + lý do, kết quả · không dùng because và so cho cùng một quan hệ',
    patternCount: 5,
  },
  {
    slug: 'imperatives',
    title: "Câu mệnh lệnh: Open the door, Don't run, Let's go",
    category: 'Câu mệnh lệnh, lời gợi ý và câu cảm thán',
    summary: 'V + … · Be + Adj · Don’t + V · Do not + V · Please + V · Let’s + V · Let’s not + V',
    patternCount: 4,
  },
  {
    slug: 'can-cannot',
    title: "Biết làm, được phép, nhờ giúp: can, can't, Can I…? Can you…?",
    category: 'Khả năng, xin phép, sở thích',
    summary:
      'S + can + V · S + can’t / cannot + V · Can + S + V? · Yes, S + can · No, S + can’t · Can I + V…? · Can you + V…? · Can + S + V + or + V?',
    patternCount: 8,
  },
  {
    slug: 'present-continuous',
    title: "Thì hiện tại tiếp diễn: I am working, isn't working, Are you…?",
    category: 'Thì hiện tại tiếp diễn',
    summary:
      'S + am / is / are + V-ing · I’m / he’s / she’s / it’s / you’re / we’re / they’re + V-ing · be + not + V-ing · Am / Is / Are + S + V-ing?',
    patternCount: 9,
  },
  {
    slug: 'continuous-vs-simple',
    title: "Hiện tại tiếp diễn dùng khi nào, so với hiện tại đơn: I work, I'm working",
    category: 'Thì hiện tại tiếp diễn',
    summary:
      'S + am / is / are + V-ing (lúc này) · now · at the moment · today · Look! · Listen! · every day / usually → hiện tại đơn · Không dùng tiếp diễn với một số động từ trạng thái',
    patternCount: 8,
  },
  {
    slug: 'like-ing',
    title: 'Nói về sở thích: like, love, enjoy + V-ing',
    category: 'Động từ đi với to hay dạng -ing',
    summary:
      'like / love / enjoy / hate + V-ing · S + don’t / doesn’t + like / love / enjoy + V-ing · Do / Does + S + like + V-ing?',
    patternCount: 4,
  },
  {
    slug: 'would-like',
    title: 'Muốn, mời lịch sự: would like, Would you like…?',
    category: 'Khả năng, xin phép, sở thích',
    summary:
      'S + would like + N · S + would like + to V · I’d / he’d / she’d / we’d / they’d like · Would you like + N / to V? · Yes, please · No, thank you',
    patternCount: 5,
  },
  {
    slug: 'past-be',
    title: 'Quá khứ của to be: was, were',
    category: 'Thì quá khứ đơn',
    summary:
      'I / he / she / it + was · you / we / they + were · yesterday / last + N / thời gian + ago · wasn’t / weren’t · Was / Were + S…? · S + was / were born + in…',
    patternCount: 5,
  },
  {
    slug: 'past-simple-positive',
    title: 'Quá khứ đơn, câu khẳng định: worked, played, went, saw',
    category: 'Thì quá khứ đơn',
    summary:
      'S + V-ed / V2 · yesterday / last … / … ago · like → liked · study → studied · stop → stopped · go → went · have → had · see → saw · get → got · buy → bought',
    patternCount: 10,
  },
  {
    slug: 'past-simple-questions',
    title: "Quá khứ đơn, phủ định, câu hỏi và cách dùng: didn't go, Did you go?",
    category: 'Thì quá khứ đơn',
    summary:
      'S + didn’t + V · Did + S + V…? · Yes, S + did · No, S + didn’t · What / Where / When / Why / How + did + S + V…? · First, S + V2. Then, S + V2.',
    patternCount: 8,
  },
  {
    slug: 'going-to',
    title: 'Dự định và dự đoán: be going to, not going to, Are you going to…?',
    category: 'Tương lai gần: be going to, be about to',
    summary:
      'S + am / is / are going to + V · be going to + V (dự định hoặc dự đoán có dấu hiệu) · be + not going to + V · Am / Is / Are + S + going to + V?',
    patternCount: 10,
  },
  {
    slug: 'comparisons',
    title: 'So sánh hơn và so sánh nhất: taller than, the tallest, the best',
    category: 'So sánh',
    summary:
      'S + be + Adj-er + than + N · big → bigger · happy → happier · good → better · bad → worse · the + Adj-est · good → the best · bad → the worst · of + all / in + nhóm',
    patternCount: 8,
  },
];
export const grammarA1PatternCount = grammarA1Lessons.reduce(
  (total, lesson) => total + lesson.patternCount,
  0
);
