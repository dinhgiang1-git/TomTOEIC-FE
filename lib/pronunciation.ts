export type PronunciationExample = { word: string; ipa: string };
export type PronunciationSound = {
  symbol: string;
  word: string;
  ipa: string;
  guide: string;
  examples: PronunciationExample[];
};
export const pronunciationGroups = [
  {
    id: 'vowels',
    title: 'Nguyên âm đơn',
    english: 'Monophthongs',
    sounds: [
      ['iː', 'see', 'siː', 'Đưa lưỡi lên cao, hướng về trước; môi hơi kéo ngang. Giữ âm dài.'],
      ['ɪ', 'sit', 'sɪt', 'Thả lỏng hơn /iː/, lưỡi thấp hơn một chút. Đọc ngắn, gọn.'],
      ['ʊ', 'good', 'ɡʊd', 'Nâng phần sau lưỡi, môi hơi tròn và thả lỏng. Đọc ngắn.'],
      ['uː', 'too', 'tuː', 'Môi tròn, lưỡi nâng cao về sau. Giữ âm dài, không thêm âm cuối.'],
      ['e', 'ten', 'ten', 'Miệng mở vừa, lưỡi hướng về trước; môi thả lỏng.'],
      [
        'ə',
        'teacher',
        'ˈtiːtʃə',
        'Thả lỏng hàm và lưỡi ở giữa miệng. Âm nhẹ, thường ở âm tiết không nhấn.',
      ],
      [
        'ɜː',
        'bird',
        'bɜːd',
        'Giữ lưỡi ở giữa miệng, môi thả lỏng. Kéo dài; từ ví dụ dùng giọng Anh–Anh.',
      ],
      ['ɔː', 'door', 'dɔː', 'Môi hơi tròn, nâng phần sau lưỡi vừa phải. Giữ âm dài.'],
      ['æ', 'cat', 'kæt', 'Hạ hàm, lưỡi thấp và hướng về trước. Miệng mở rộng hơn /e/.'],
      ['ʌ', 'cup', 'kʌp', 'Miệng mở vừa, môi thả lỏng. Đọc ngắn ở âm tiết có trọng âm.'],
      ['ɑː', 'car', 'kɑː', 'Hạ hàm, lưỡi thấp về phía sau; môi không tròn. Giữ âm dài.'],
      ['ɒ', 'hot', 'hɒt', 'Miệng mở, môi hơi tròn; lưỡi thấp về sau. Đọc ngắn.'],
    ],
  },
  {
    id: 'diphthongs',
    title: 'Nguyên âm đôi',
    english: 'Diphthongs',
    sounds: [
      ['ɪə', 'here', 'hɪə', 'Bắt đầu từ /ɪ/, lướt nhẹ về /ə/ trong cùng một âm tiết.'],
      ['eɪ', 'wait', 'weɪt', 'Bắt đầu gần /e/, nâng lưỡi và lướt về /ɪ/.'],
      [
        'ʊə',
        'tour',
        'tʊə',
        'Từ /ʊ/, thả lỏng môi và lướt về /ə/. Một số giọng hiện đại đọc tour với /ɔː/.',
      ],
      ['ɔɪ', 'boy', 'bɔɪ', 'Bắt đầu với môi tròn ở /ɔ/, rồi kéo nhẹ sang /ɪ/.'],
      ['əʊ', 'show', 'ʃəʊ', 'Bắt đầu ở giữa miệng, rồi tròn môi và lướt về /ʊ/.'],
      [
        'eə',
        'hair',
        'heə',
        'Từ vị trí gần /e/, lướt về /ə/. Cách thể hiện âm này thay đổi theo giọng.',
      ],
      ['aɪ', 'my', 'maɪ', 'Mở miệng ở đầu âm, rồi nâng lưỡi và lướt về /ɪ/.'],
      ['aʊ', 'cow', 'kaʊ', 'Mở miệng ở đầu âm, rồi tròn môi và lướt về /ʊ/.'],
    ],
  },
  {
    id: 'consonants',
    title: 'Phụ âm',
    english: 'Consonants',
    sounds: [
      ['p', 'pen', 'pen', 'Khép hai môi, giữ hơi rồi bật ra. Dây thanh không rung.'],
      ['b', 'book', 'bʊk', 'Khép hai môi rồi bật ra như /p/, đồng thời làm rung dây thanh.'],
      [
        't',
        'ten',
        'ten',
        'Đầu lưỡi chạm vùng lợi sau răng trên, rồi bật ra. Không rung dây thanh.',
      ],
      ['d', 'dog', 'dɒɡ', 'Đầu lưỡi chạm vùng lợi sau răng trên rồi bật ra, có rung dây thanh.'],
      ['k', 'cat', 'kæt', 'Nâng phần sau lưỡi chạm ngạc mềm rồi bật hơi ra. Không rung dây thanh.'],
      ['ɡ', 'go', 'ɡəʊ', 'Nâng phần sau lưỡi rồi bật ra như /k/, có rung dây thanh.'],
      [
        'tʃ',
        'chair',
        'tʃeə',
        'Chặn hơi bằng lưỡi rồi nhả thành âm xát, trong một chuyển động liền.',
      ],
      ['dʒ', 'job', 'dʒɒb', 'Tạo vị trí như /tʃ/ nhưng có rung dây thanh.'],
      ['f', 'fish', 'fɪʃ', 'Răng trên chạm nhẹ môi dưới, đẩy hơi qua khe. Không rung dây thanh.'],
      ['v', 'very', 'ˈveri', 'Răng trên chạm nhẹ môi dưới như /f/, đồng thời rung dây thanh.'],
      [
        'θ',
        'think',
        'θɪŋk',
        'Đầu lưỡi đặt nhẹ giữa hai hàm răng; đẩy hơi ra, không rung dây thanh.',
      ],
      ['ð', 'this', 'ðɪs', 'Đặt lưỡi như /θ/ và làm rung dây thanh.'],
      [
        's',
        'see',
        'siː',
        'Đưa lưỡi gần vùng lợi, tạo khe hẹp để hơi đi qua. Không rung dây thanh.',
      ],
      ['z', 'zoo', 'zuː', 'Giữ vị trí gần /s/ nhưng làm rung dây thanh.'],
      [
        'ʃ',
        'she',
        'ʃiː',
        'Môi hơi tròn, lưỡi lùi sau vùng lợi; đẩy hơi qua khe, không rung dây thanh.',
      ],
      [
        'ʒ',
        'vision',
        'ˈvɪʒən',
        'Giữ vị trí như /ʃ/ và làm rung dây thanh. Chú ý âm ở giữa từ vision.',
      ],
      ['h', 'hat', 'hæt', 'Thở nhẹ ra qua miệng, giữ đường hơi mở.'],
      ['m', 'man', 'mæn', 'Khép hai môi, rung dây thanh và để hơi thoát qua mũi.'],
      ['n', 'no', 'nəʊ', 'Đầu lưỡi chạm vùng lợi sau răng trên; hơi thoát qua mũi.'],
      [
        'ŋ',
        'sing',
        'sɪŋ',
        'Nâng phần sau lưỡi; hơi thoát qua mũi. Trong sing, không thêm /ɡ/ ở cuối.',
      ],
      ['l', 'leg', 'leɡ', 'Đầu lưỡi chạm vùng lợi sau răng trên; hơi đi qua hai bên lưỡi.'],
      ['r', 'red', 'red', 'Đầu lưỡi nâng lên nhưng không chạm ngạc. Không rung đầu lưỡi.'],
      [
        'j',
        'yes',
        'jes',
        'Nâng giữa lưỡi gần ngạc cứng rồi chuyển nhanh sang nguyên âm tiếp theo.',
      ],
      ['w', 'we', 'wiː', 'Tròn môi rồi mở nhanh để chuyển sang nguyên âm tiếp theo.'],
    ],
  },
] as const;

const additionalExamples = {
  iː: [
    ['tree', 'triː'],
    ['sheep', 'ʃiːp'],
  ],
  ɪ: [
    ['ship', 'ʃɪp'],
    ['fish', 'fɪʃ'],
  ],
  ʊ: [
    ['book', 'bʊk'],
    ['foot', 'fʊt'],
  ],
  uː: [
    ['blue', 'bluː'],
    ['food', 'fuːd'],
  ],
  e: [
    ['bed', 'bed'],
    ['pen', 'pen'],
  ],
  ə: [
    ['about', 'əˈbaʊt'],
    ['water', 'ˈwɔːtə'],
  ],
  ɜː: [
    ['nurse', 'nɜːs'],
    ['work', 'wɜːk'],
  ],
  ɔː: [
    ['ball', 'bɔːl'],
    ['four', 'fɔː'],
  ],
  æ: [
    ['hat', 'hæt'],
    ['bag', 'bæɡ'],
  ],
  ʌ: [
    ['sun', 'sʌn'],
    ['bus', 'bʌs'],
  ],
  ɑː: [
    ['park', 'pɑːk'],
    ['arm', 'ɑːm'],
  ],
  ɒ: [
    ['dog', 'dɒɡ'],
    ['clock', 'klɒk'],
  ],
  ɪə: [
    ['ear', 'ɪə'],
    ['near', 'nɪə'],
  ],
  eɪ: [
    ['day', 'deɪ'],
    ['face', 'feɪs'],
  ],
  ʊə: [
    ['pure', 'pjʊə'],
    ['cure', 'kjʊə'],
  ],
  ɔɪ: [
    ['toy', 'tɔɪ'],
    ['coin', 'kɔɪn'],
  ],
  əʊ: [
    ['go', 'ɡəʊ'],
    ['home', 'həʊm'],
  ],
  eə: [
    ['chair', 'tʃeə'],
    ['air', 'eə'],
  ],
  aɪ: [
    ['eye', 'aɪ'],
    ['bike', 'baɪk'],
  ],
  aʊ: [
    ['now', 'naʊ'],
    ['house', 'haʊs'],
  ],
  p: [
    ['pig', 'pɪɡ'],
    ['cup', 'kʌp'],
  ],
  b: [
    ['ball', 'bɔːl'],
    ['baby', 'ˈbeɪbi'],
  ],
  t: [
    ['tea', 'tiː'],
    ['cat', 'kæt'],
  ],
  d: [
    ['day', 'deɪ'],
    ['bed', 'bed'],
  ],
  k: [
    ['key', 'kiː'],
    ['cake', 'keɪk'],
  ],
  ɡ: [
    ['green', 'ɡriːn'],
    ['bag', 'bæɡ'],
  ],
  tʃ: [
    ['cheese', 'tʃiːz'],
    ['watch', 'wɒtʃ'],
  ],
  dʒ: [
    ['juice', 'dʒuːs'],
    ['bridge', 'brɪdʒ'],
  ],
  f: [
    ['five', 'faɪv'],
    ['leaf', 'liːf'],
  ],
  v: [
    ['van', 'væn'],
    ['love', 'lʌv'],
  ],
  θ: [
    ['three', 'θriː'],
    ['bath', 'bɑːθ'],
  ],
  ð: [
    ['that', 'ðæt'],
    ['mother', 'ˈmʌðə'],
  ],
  s: [
    ['sun', 'sʌn'],
    ['bus', 'bʌs'],
  ],
  z: [
    ['zero', 'ˈzɪərəʊ'],
    ['nose', 'nəʊz'],
  ],
  ʃ: [
    ['ship', 'ʃɪp'],
    ['fish', 'fɪʃ'],
  ],
  ʒ: [
    ['measure', 'ˈmeʒə'],
    ['pleasure', 'ˈpleʒə'],
  ],
  h: [
    ['hand', 'hænd'],
    ['home', 'həʊm'],
  ],
  m: [
    ['moon', 'muːn'],
    ['milk', 'mɪlk'],
  ],
  n: [
    ['nine', 'naɪn'],
    ['sun', 'sʌn'],
  ],
  ŋ: [
    ['king', 'kɪŋ'],
    ['ring', 'rɪŋ'],
  ],
  l: [
    ['light', 'laɪt'],
    ['ball', 'bɔːl'],
  ],
  r: [
    ['rain', 'reɪn'],
    ['road', 'rəʊd'],
  ],
  j: [
    ['yellow', 'ˈjeləʊ'],
    ['you', 'juː'],
  ],
  w: [
    ['water', 'ˈwɔːtə'],
    ['window', 'ˈwɪndəʊ'],
  ],
} satisfies Record<
  (typeof pronunciationGroups)[number]['sounds'][number][0],
  readonly [string, string][]
>;

export function groupSounds(index: number): PronunciationSound[] {
  return pronunciationGroups[index].sounds.map(([symbol, word, ipa, guide]) => ({
    symbol,
    word,
    ipa,
    guide,
    examples: [{ word, ipa }, ...additionalExamples[symbol].map(([word, ipa]) => ({ word, ipa }))],
  }));
}
