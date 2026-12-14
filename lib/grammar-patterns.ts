export type GrammarPattern = {
  exampleCount?: number; exerciseCount?: number; detailsLoaded?: boolean;
  apiPath?: string;
  apiId?: string;
  shortMeaning?: string;
  formula: string;
  explanation: string;
  example: string;
  translation: string;
};

export type GrammarLessonDetail = {
  englishTopic: string;
  summaryLine?: string;
  patterns: GrammarPattern[];
};

export const grammarA1Details: Record<string, GrammarLessonDetail> = {
  'to-be': {
    englishTopic: 'The verb be: positive and negative',
    summaryLine:
      "I am · he / she / it is · you / we / they are · N số ít + is · N số nhiều + are · S + be + N / Adj / nơi chốn · I'm · he's / she's / it's · you're / we're / they're · S + am / is / are + not · S + be + not + N / Adj / nơi chốn · is not → isn't · are not → aren't · I'm not · he's not · they're not",
    patterns: [
      {
        formula: 'I am · he / she / it is · you / we / they are',
        explanation:
          'Động từ be ở hiện tại có ba dạng: am, is, are. Chọn dạng nào là do chủ ngữ quyết định. Với đại từ thì I đi với am, he / she / it đi với is, còn you / we / they đi với are.',
        example: 'I am a student.',
        translation: 'Tôi là học sinh.',
      },
      {
        formula: 'N số ít + is · N số nhiều + are',
        explanation:
          'Khi chủ ngữ là tên người hay một danh từ, hãy thử thay nó bằng đại từ. Thay được bằng he, she, it (một người, một vật, không đếm được) thì dùng is; thay được bằng they (từ hai trở lên) thì dùng are.',
        example: 'Mr Lee is our manager.',
        translation: 'Ông Lee là quản lý của chúng tôi.',
      },
      {
        formula: 'S + be + N / Adj / nơi chốn',
        explanation:
          'Sau be cần một phần nói rõ về chủ ngữ. Phần đó thường là một danh từ (là ai, là cái gì), một tính từ (thế nào) hoặc một cụm từ chỉ nơi chốn.',
        example: 'My brother is an engineer.',
        translation: 'Anh trai tôi là kỹ sư.',
      },
      {
        formula: "I'm · he's / she's / it's · you're / we're / they're",
        explanation:
          "Khi nói và khi viết thân mật, đại từ và be được viết liền thành một từ, dấu nháy (') thay cho chữ cái bị bỏ.",
        example: "I'm from Vietnam.",
        translation: 'Tôi đến từ Việt Nam.',
      },
      {
        formula: 'S + am / is / are + not',
        explanation:
          'Muốn nói điều ngược lại với câu khẳng định, chỉ cần đặt not ngay sau am, is hoặc are. Các phần khác của câu giữ nguyên, be vẫn chọn theo chủ ngữ.',
        example: 'I am not busy today.',
        translation: 'Hôm nay tôi không bận.',
      },
      {
        formula: 'S + be + not + N / Adj / nơi chốn',
        explanation:
          'Phần đứng sau not giống hệt câu khẳng định: một danh từ, một tính từ, một nơi chốn hay quê quán.',
        example: "My father isn't a doctor.",
        translation: 'Bố tôi không phải là bác sĩ.',
      },
      {
        formula: "is not → isn't · are not → aren't",
        explanation:
          "Khi nói và viết thông thường, not được nối vào be: is not thành isn't, are not thành aren't. Dấu nháy thay cho chữ o của not.",
        example: "Anna isn't at her desk.",
        translation: 'Anna không ở bàn làm việc.',
      },
      {
        formula: "I'm not · he's not · they're not",
        explanation:
          "Còn một cách viết gọn nữa: viết gọn đại từ với be rồi giữ nguyên not, ví dụ he's not, we're not. Với he, she, it, you, we, they có thể dùng một trong hai cách; riêng I chỉ có I'm not.",
        example: "I'm not sure.",
        translation: 'Tôi không chắc.',
      },
    ],
  },
  'to-be-questions': {
    englishTopic: 'The verb be: questions and short answers',
    patterns: [
      {
        formula: 'Am / Is / Are + S + …?',
        explanation:
          'Để đặt câu hỏi Yes/No với to be, chỉ cần đưa am, is hoặc are lên trước chủ ngữ. Phần còn lại phía sau giữ nguyên.',
        example: 'Are you ready for the meeting?',
        translation: 'Bạn đã sẵn sàng cho cuộc họp chưa?',
      },
      {
        formula: 'Yes, S + am / is / are',
        explanation:
          'Khi trả lời ngắn khẳng định, dùng Yes + đại từ chủ ngữ + am / is / are đầy đủ (không viết tắt trong câu trả lời ngắn khẳng định).',
        example: 'Yes, I am. / Yes, she is.',
        translation: 'Vâng, đúng vậy.',
      },
      {
        formula: "No, S + am not / isn't / aren't",
        explanation:
          "Khi trả lời ngắn phủ định, dùng No + đại từ chủ ngữ + 'm not / isn't / aren't.",
        example: "No, they aren't at the office.",
        translation: 'Không, họ không có ở văn phòng.',
      },
      {
        formula: 'Is / Are + tên riêng / danh từ + …?',
        explanation:
          'Chủ ngữ cũng có thể là tên người hoặc danh từ số ít/số nhiều. Một người/vật dùng Is, từ hai trở lên dùng Are.',
        example: 'Is the printer on the second floor?',
        translation: 'Máy in có ở tầng hai không?',
      },
    ],
  },
  'plural-nouns': {
    englishTopic: 'Plural nouns: regular and irregular forms',
    patterns: [
      {
        formula: 'N + -s / -es',
        explanation:
          'Phần lớn danh từ đếm được tạo số nhiều bằng cách thêm -s. Nếu tận cùng là -s, -ss, -sh, -ch, -x, -z thì thêm -es.',
        example: 'We have three boxes of folders.',
        translation: 'Chúng tôi có ba hộp bìa hồ sơ.',
      },
      {
        formula: 'phụ âm + y → -ies',
        explanation:
          'Danh từ kết thúc bằng một phụ âm + y thì đổi y thành i rồi thêm -es (city → cities, company → companies).',
        example: 'Our partners work in big cities.',
        translation: 'Các đối tác của chúng tôi làm việc ở những thành phố lớn.',
      },
      {
        formula: 'man → men · woman → women',
        explanation:
          'Một số danh từ chỉ người đổi nguyên âm khi chuyển sang số nhiều thay vì thêm -s.',
        example: 'Two men are waiting in the lobby.',
        translation: 'Hai người đàn ông đang đợi ở sảnh.',
      },
      {
        formula: 'child → children · person → people · foot → feet',
        explanation:
          'Các danh từ bất quy tắc quen thuộc cần nhớ riêng hình thức số nhiều vì không theo quy tắc -s/-es.',
        example: 'Many people visit the museum every week.',
        translation: 'Nhiều người đến thăm bảo tàng mỗi tuần.',
      },
      {
        formula: 'Danh từ số nhiều + are',
        explanation:
          'Khi danh từ ở dạng số nhiều đóng vai trò chủ ngữ, động từ to be phải đi ở dạng are (hoặc động từ nguyên mẫu).',
        example: 'The new chairs are very comfortable.',
        translation: 'Những chiếc ghế mới rất thoải mái.',
      },
    ],
  },
  articles: {
    englishTopic: 'Articles: a, an, the',
    patterns: [
      {
        formula: 'a + âm phụ âm · an + âm nguyên âm',
        explanation:
          'Dùng a trước từ bắt đầu bằng âm phụ âm (a book, a university) và an trước âm nguyên âm (an egg, an hour).',
        example: 'Wait an hour and read a report.',
        translation: 'Hãy đợi một tiếng và đọc một bản báo cáo.',
      },
      {
        formula: 'S + be + a / an + nghề nghiệp',
        explanation:
          'Khi nói ai đó làm nghề gì bằng danh từ số ít, tiếng Anh luôn cần mạo từ a hoặc an trước tên nghề.',
        example: 'My colleague is an accountant.',
        translation: 'Đồng nghiệp của tôi là một kế toán viên.',
      },
      {
        formula: 'a / an (lần đầu) → the (đã biết)',
        explanation:
          'Lần đầu nhắc tới sự vật chưa xác định dùng a/an; khi người nghe đã biết đó là vật nào thì chuyển sang dùng the.',
        example: 'I bought a pen. The pen is blue.',
        translation: 'Tôi đã mua một cây bút. Cây bút đó màu xanh.',
      },
      {
        formula: 'the sun · the only + N',
        explanation:
          'Dùng the trước những sự vật duy nhất trong bối cảnh (the sun, the sky, the internet) hoặc đi với the only.',
        example: 'He is the only manager in this branch.',
        translation: 'Anh ấy là quản lý duy nhất ở chi nhánh này.',
      },
    ],
  },
  demonstratives: {
    englishTopic: 'Demonstratives: this, that, these, those',
    patterns: [
      {
        formula: 'this + N số ít (gần) · that + N số ít (xa)',
        explanation:
          'Dùng this cho một người/vật ở gần người nói và that cho một người/vật ở xa hơn về vị trí hoặc thời gian.',
        example: 'This desk is mine, and that desk is yours.',
        translation: 'Bàn này là của tôi, còn bàn kia là của bạn.',
      },
      {
        formula: 'these + N số nhiều (gần) · those + N số nhiều (xa)',
        explanation:
          'Khi nói từ hai người/vật trở lên, dùng these (ở gần) hoặc those (ở xa) kèm danh từ số nhiều.',
        example: 'These folders are ready for signing.',
        translation: 'Những tập hồ sơ này đã sẵn sàng để ký.',
      },
      {
        formula: 'this / that + is · these / those + are',
        explanation:
          'Đại từ chỉ định cũng có thể đứng một mình làm chủ ngữ: this/that đi với is, còn these/those đi với are.',
        example: 'That is a very helpful idea.',
        translation: 'Đó là một ý tưởng rất hữu ích.',
      },
      {
        formula: 'This is + tên (giới thiệu người / gọi điện)',
        explanation:
          'Trong giao tiếp và nghe điện thoại, tiếng Anh dùng "This is..." để tự giới thiệu hoặc giới thiệu ai đó.',
        example: 'Hello, this is Linh speaking.',
        translation: 'Xin chào, tôi là Linh đang nghe máy đây.',
      },
    ],
  },
  adjectives: {
    englishTopic: 'Adjectives: position and degree',
    patterns: [
      {
        formula: '(a / an / the) + Adj + N',
        explanation:
          'Tính từ miêu tả luôn đứng trước danh từ mà nó bổ nghĩa. Khi có mạo từ a/an thì chọn theo âm đầu của tính từ.',
        example: 'We work in a quiet office.',
        translation: 'Chúng tôi làm việc trong một văn phòng yên tĩnh.',
      },
      {
        formula: 'S + am / is / are + Adj',
        explanation:
          'Tính từ cũng có thể đứng sau động từ to be để mô tả tính chất, trạng thái của chủ ngữ.',
        example: 'The schedule is very clear.',
        translation: 'Lịch trình rất rõ ràng.',
      },
      {
        formula: 'Tính từ không thêm -s với danh từ số nhiều',
        explanation:
          'Khác với danh từ, tính từ tiếng Anh luôn giữ nguyên dạng dù đi cùng danh từ số ít hay số nhiều.',
        example: 'There are two big windows in the room.',
        translation: 'Có hai cửa sổ lớn trong phòng.',
      },
      {
        formula: 'be + very + Adj · a very + Adj + N',
        explanation:
          'Đặt trạng từ mức độ như very, quite, really ngay trước tính từ để nhấn mạnh mức độ.',
        example: 'She is a very careful assistant.',
        translation: 'Cô ấy là một trợ lý rất cẩn thận.',
      },
    ],
  },
  possessives: {
    englishTopic: "Possessive adjectives and 's",
    patterns: [
      {
        formula: 'my · your · his · her · its · our · their + N',
        explanation:
          'Tính từ sở hữu luôn đứng trước danh từ (hoặc trước Adj + N) và không đi kèm a/an/the.',
        example: 'Please check your email before noon.',
        translation: 'Vui lòng kiểm tra email của bạn trước buổi trưa.',
      },
      {
        formula: 'Tom → his + N · Anna → her + N',
        explanation:
          'Chọn his nếu chủ sở hữu là nam, her nếu là nữ và its cho sự vật, công ty hay con vật.',
        example: 'Lan forgot her notebook at home.',
        translation: 'Lan quên quyển sổ tay của cô ấy ở nhà.',
      },
      {
        formula: "N số ít + 's + N",
        explanation:
          "Để nói cái gì thuộc về một người hay tổ chức, thêm 's vào sau danh từ chỉ chủ sở hữu.",
        example: "The manager's office is next to the lift.",
        translation: 'Phòng của quản lý nằm cạnh thang máy.',
      },
      {
        formula: "N số nhiều có -s + '",
        explanation:
          "Nếu danh từ số nhiều đã có sẵn chữ s ở cuối, chỉ cần thêm dấu nháy (') chứ không thêm chữ s nữa.",
        example: "My parents' house has a small garden.",
        translation: 'Ngôi nhà của bố mẹ tôi có một khu vườn nhỏ.',
      },
      {
        formula: "N số nhiều bất quy tắc + 's",
        explanation:
          "Với danh từ số nhiều không kết thúc bằng -s (men, children, people), vẫn thêm đầy đủ 's.",
        example: "The children's coats are on the shelf.",
        translation: 'Áo khoác của bọn trẻ đang ở trên kệ.',
      },
      {
        formula: 'the + N + of + the + N',
        explanation:
          'Với đồ vật, tòa nhà hoặc khái niệm, thường dùng cấu trúc "of" thay cho sở hữu cách.',
        example: 'The door of the meeting room is locked.',
        translation: 'Cửa của phòng họp đang bị khóa.',
      },
      {
        formula: 'Whose + N + is this / are these?',
        explanation:
          'Dùng Whose để hỏi món đồ nào đó thuộc về ai.',
        example: 'Whose umbrella is this?',
        translation: 'Chiếc ô này là của ai vậy?',
      },
    ],
  },
  'place-prepositions': {
    englishTopic: 'Prepositions of place: in, on, at, next to',
    patterns: [
      {
        formula: 'in + không gian bên trong',
        explanation:
          'Dùng in khi người hay vật nằm ở bên trong một phòng, tòa nhà, hộp, thành phố hoặc quốc gia.',
        example: 'The files are in the cabinet.',
        translation: 'Tài liệu đang ở trong tủ hồ sơ.',
      },
      {
        formula: 'on + bề mặt',
        explanation:
          'Dùng on khi vật nằm tiếp xúc trên bề mặt (bàn, tường, sàn nhà, tầng lầu).',
        example: 'Your coffee cup is on the desk.',
        translation: 'Cốc cà phê của bạn đang ở trên bàn.',
      },
      {
        formula: 'at + địa điểm cụ thể · at home / work / school',
        explanation:
          'Dùng at cho một điểm mốc (trạm xe, cửa ra vào) hoặc cụm cố định như at home, at work, at school.',
        example: 'Everyone is at work early today.',
        translation: 'Hôm nay mọi người đều có mặt ở chỗ làm sớm.',
      },
      {
        formula: 'under · behind · in front of · next to · between · opposite',
        explanation:
          'Các giới từ chỉ vị trí tương đối giúp mô tả chính xác vật này ở đâu so với vật kia.',
        example: 'The pharmacy is next to the bank.',
        translation: 'Hiệu thuốc nằm ngay cạnh ngân hàng.',
      },
    ],
  },
  'there-is-are': {
    englishTopic: 'There is and there are',
    patterns: [
      {
        formula: 'there is + N số ít / không đếm được + nơi chốn',
        explanation:
          'Dùng there is (viết tắt there\'s) để nói có một vật hoặc một lượng chất gì đó ở một nơi.',
        example: 'There is a calendar on the wall.',
        translation: 'Có một tờ lịch ở trên tường.',
      },
      {
        formula: 'there are + N số nhiều + nơi chốn',
        explanation:
          'Khi nói có từ hai vật hoặc hai người trở lên, dùng there are kèm danh từ số nhiều.',
        example: 'There are twelve chairs around the table.',
        translation: 'Có mười hai chiếc ghế quanh chiếc bàn.',
      },
      {
        formula: "there isn't / there aren't",
        explanation:
          'Phủ định chỉ cần thêm not sau is hoặc are để nói không có gì ở đâu.',
        example: "There aren't any seats left.",
        translation: 'Không còn chỗ ngồi nào trống cả.',
      },
      {
        formula: 'Is there…? / Are there…? → Yes, there is / are',
        explanation:
          'Đảo is hoặc are lên trước there để hỏi, và trả lời ngắn bằng Yes/No tương ứng.',
        example: 'Is there a bank near here? — Yes, there is.',
        translation: 'Gần đây có ngân hàng nào không? — Có đấy.',
      },
    ],
  },
  'impersonal-it': {
    englishTopic: 'Using it for weather, time, dates, and distance',
    patterns: [
      {
        formula: "It's + Adj thời tiết",
        explanation:
          'Tiếng Anh dùng chủ ngữ giả It để nói về thời tiết hiện tại hoặc trong ngày.',
        example: "It's sunny and warm this morning.",
        translation: 'Sáng nay trời nắng và ấm.',
      },
      {
        formula: "It's + số + degrees",
        explanation:
          'Khi báo nhiệt độ, dùng It is + con số + degrees (Celsius).',
        example: "It's twenty-eight degrees outside.",
        translation: 'Ngoài trời đang hai mươi tám độ.',
      },
      {
        formula: "It's + giờ (o'clock / half past / quarter to)",
        explanation:
          'Khi trả lời câu hỏi "What time is it?", luôn bắt đầu bằng It\'s + giờ.',
        example: "It's half past eight now.",
        translation: 'Bây giờ là tám giờ rưỡi.',
      },
      {
        formula: "It's + thứ / the + số thứ tự + of + tháng",
        explanation:
          'Dùng It\'s để nói hôm nay là thứ mấy hoặc ngày bao nhiêu.',
        example: "It's Monday, the fifth of May.",
        translation: 'Hôm nay là thứ Hai, ngày năm tháng Năm.',
      },
      {
        formula: "It's + khoảng cách + from … to …",
        explanation:
          'Dùng It\'s + khoảng cách (metres, kilometres) hoặc thời gian đi lại để nói từ nơi này đến nơi khác bao xa.',
        example: "It's five kilometres from here to the station.",
        translation: 'Từ đây đến nhà ga dài năm ki-lô-mét.',
      },
    ],
  },
  'time-prepositions': {
    englishTopic: 'Prepositions of time: at, on, in',
    patterns: [
      {
        formula: 'at + giờ · at noon / night / the weekend',
        explanation:
          'Dùng at cho mốc giờ chính xác và các thời điểm cố định như at noon, at midnight, at night.',
        example: 'Our train leaves at 7:30 a.m.',
        translation: 'Chuyến tàu của chúng tôi khởi hành lúc 7 giờ 30 sáng.',
      },
      {
        formula: 'on + thứ / ngày tháng cụ thể',
        explanation:
          'Dùng on cho các ngày trong tuần, ngày tháng đầy đủ hoặc một buổi của ngày cụ thể (on Monday morning).',
        example: 'We have a team meeting on Tuesday.',
        translation: 'Chúng tôi có cuộc họp nhóm vào thứ Ba.',
      },
      {
        formula: 'in + tháng / năm / mùa · in the morning / afternoon / evening',
        explanation:
          'Dùng in cho khoảng thời gian dài (tháng, năm, mùa) và các buổi trong ngày (ngoại trừ at night).',
        example: 'The project starts in October.',
        translation: 'Dự án bắt đầu vào tháng Mười.',
      },
      {
        formula: 'Không dùng giới từ trước next / last / this / every',
        explanation:
          'Khi trước danh từ thời gian đã có next, last, this hoặc every thì bỏ at, on, in.',
        example: 'I visit my parents every weekend.',
        translation: 'Tôi về thăm bố mẹ vào mỗi cuối tuần.',
      },
    ],
  },
  'present-simple': {
    englishTopic: 'Present simple: forms and questions',
    patterns: [
      {
        formula: 'I / you / we / they + V (nguyên mẫu)',
        explanation:
          'Với chủ ngữ I, you, we, they hoặc danh từ số nhiều, động từ ở thì hiện tại đơn giữ nguyên dạng gốc.',
        example: 'We check the schedule every morning.',
        translation: 'Chúng tôi kiểm tra lịch trình mỗi sáng.',
      },
      {
        formula: 'he / she / it + V-s / V-es',
        explanation:
          'Khi chủ ngữ là ngôi thứ ba số ít (he, she, it, một người/vật), thêm -s vào động từ; thêm -es sau -s, -sh, -ch, -x, -o.',
        example: 'She prints the agenda before noon.',
        translation: 'Cô ấy in chương trình nghị sự trước buổi trưa.',
      },
      {
        formula: 'phụ âm + y → -ies · have → has · go → goes',
        explanation:
          'Động từ tận cùng bằng phụ âm + y đổi thành -ies (study → studies); lưu ý have → has, go → goes, do → does.',
        example: 'He studies English after work.',
        translation: 'Anh ấy học tiếng Anh sau giờ làm.',
      },
      {
        formula: "I / you / we / they + don't + V",
        explanation:
          "Câu phủ định dùng trợ động từ do not (don't) trước động từ nguyên mẫu.",
        example: "They don't work on Sundays.",
        translation: 'Họ không làm việc vào Chủ nhật.',
      },
      {
        formula: "he / she / it + doesn't + V (bỏ -s)",
        explanation:
          "Với ngôi thứ ba số ít, dùng does not (doesn't) và đưa động từ chính về nguyên mẫu (không thêm -s/-es nữa).",
        example: "She doesn't drink coffee in the evening.",
        translation: 'Cô ấy không uống cà phê vào buổi tối.',
      },
      {
        formula: 'Do + I / you / we / they + V…?',
        explanation:
          'Đặt Do lên đầu câu để tạo câu hỏi Yes/No cho chủ ngữ I, you, we, they và giữ động từ nguyên mẫu.',
        example: 'Do you live near the office?',
        translation: 'Bạn có sống gần văn phòng không?',
      },
      {
        formula: 'Does + he / she / it + V…?',
        explanation:
          'Với chủ ngữ số ít he, she, it, đặt Does ở đầu câu và để động từ chính ở dạng nguyên mẫu.',
        example: 'Does this bus stop at the library?',
        translation: 'Xe buýt này có dừng ở thư viện không?',
      },
      {
        formula: 'Yes, S + do / does',
        explanation:
          'Trả lời ngắn khẳng định lặp lại trợ động từ do hoặc does theo đúng chủ ngữ.',
        example: 'Does Mai speak Japanese? — Yes, she does.',
        translation: 'Mai có nói tiếng Nhật không? — Có, cô ấy có.',
      },
      {
        formula: "No, S + don't / doesn't",
        explanation:
          "Trả lời ngắn phủ định dùng don't hoặc doesn't.",
        example: "Do you have a spare charger? — No, I don't.",
        translation: 'Bạn có dây sạc dự phòng không? — Không, tôi không có.',
      },
    ],
  },
  'present-simple-uses': {
    englishTopic: 'When to use the present simple',
    patterns: [
      {
        formula: 'Thói quen lặp lại (every day, at the weekend)',
        explanation:
          'Dùng thì hiện tại đơn cho hoạt động diễn ra đều đặn hằng ngày, hằng tuần hoặc theo thói quen.',
        example: 'I take the subway to work every day.',
        translation: 'Tôi đi tàu điện ngầm đi làm mỗi ngày.',
      },
      {
        formula: 'Sự thật hiển nhiên và điều lâu dài',
        explanation:
          'Dùng cho sự thật tự nhiên, quê quán, nghề nghiệp hoặc tình huống ổn định lâu dài.',
        example: 'Water boils at 100 degrees Celsius.',
        translation: 'Nước sôi ở 100 độ C.',
      },
      {
        formula: 'Động từ trạng thái: like / know / have / need / want',
        explanation:
          'Các động từ chỉ cảm xúc, nhận thức, sở hữu thường dùng ở hiện tại đơn kể cả khi nói về lúc hiện tại.',
        example: 'We need two more chairs for guests.',
        translation: 'Chúng tôi cần thêm hai chiếc ghế cho khách.',
      },
      {
        formula: 'every + N số ít',
        explanation:
          'Sau every luôn là danh từ đếm được số ít (every morning, every week, every year).',
        example: 'Every morning starts with a short briefing.',
        translation: 'Mỗi buổi sáng đều bắt đầu bằng cuộc họp nhanh.',
      },
      {
        formula: 'once / twice / three times a + N',
        explanation:
          'Nói tần suất thực hiện bao nhiêu lần trong một ngày, tuần hoặc tháng.',
        example: 'Our team cleans the studio twice a week.',
        translation: 'Nhóm chúng tôi dọn phòng thu hai lần một tuần.',
      },
    ],
  },
  'frequency-adverbs': {
    englishTopic: 'Adverbs of frequency',
    patterns: [
      {
        formula: 'always > usually > often > sometimes > rarely > never',
        explanation:
          'Thứ tự mức độ thường xuyên từ 100% (always) xuống 0% (never). Lưu ý never đã mang nghĩa phủ định nên động từ đi kèm ở thể khẳng định.',
        example: 'He never misses a deadline.',
        translation: 'Anh ấy không bao giờ trễ hạn.',
      },
      {
        formula: 'S + be + Adv tần suất',
        explanation:
          'Khi trong câu dùng động từ to be (am, is, are), trạng từ tần suất đứng ngay SAU to be.',
        example: 'She is always punctual for meetings.',
        translation: 'Cô ấy luôn đúng giờ trong các cuộc họp.',
      },
      {
        formula: 'S + Adv tần suất + V thường',
        explanation:
          'Với động từ thường (work, go, read...), trạng từ tần suất đứng TRƯỚC động từ chính.',
        example: 'We usually eat lunch at twelve.',
        translation: 'Chúng tôi thường ăn trưa lúc mười hai giờ.',
      },
      {
        formula: 'How often + do / does + S + V?',
        explanation:
          'Dùng từ để hỏi How often để hỏi tần suất ai đó làm việc gì.',
        example: 'How often do you back up your files?',
        translation: 'Bạn sao lưu dữ liệu bao lâu một lần?',
      },
    ],
  },
  'word-order': {
    englishTopic: 'Basic sentence word order (SVOPT)',
    patterns: [
      {
        formula: 'S + V (chủ ngữ + động từ)',
        explanation:
          'Câu đơn tối thiểu gồm chủ ngữ thực hiện hành động và động từ theo sau.',
        example: 'The meeting started.',
        translation: 'Cuộc họp đã bắt đầu.',
      },
      {
        formula: 'S + V + O (tân ngữ đứng liền động từ)',
        explanation:
          'Tân ngữ (người hoặc vật chịu tác động) luôn bám sát ngay sau động từ, không chèn trạng từ nơi chốn hay thời gian vào giữa.',
        example: 'I read the contract carefully.',
        translation: 'Tôi đọc bản hợp đồng rất cẩn thận.',
      },
      {
        formula: 'Nơi chốn trước Thời gian',
        explanation:
          'Khi có cả cụm chỉ nơi chốn và thời gian ở cuối câu, nơi chốn đứng trước và thời gian đứng sau cùng.',
        example: 'They meet at the cafe every Friday.',
        translation: 'Họ gặp nhau ở quán cà phê vào mỗi thứ Sáu.',
      },
      {
        formula: 'S + V + (O) + nơi chốn + thời gian',
        explanation:
          'Trình tự chuẩn đầy đủ trong câu khẳng định tiếng Anh: Chủ ngữ → Động từ → Tân ngữ → Nơi chốn → Thời gian.',
        example: 'I drink coffee at home every morning.',
        translation: 'Tôi uống cà phê ở nhà mỗi sáng.',
      },
    ],
  },
  'object-pronouns': {
    englishTopic: 'Object pronouns: me, him, her, us, them',
    patterns: [
      {
        formula: 'I → me · he → him · she → her · we → us · they → them',
        explanation:
          'Khi đại từ đóng vai trò nhận hành động thay vì thực hiện hành động, đổi sang dạng tân ngữ (riêng you và it giữ nguyên).',
        example: 'Everyone knows her in this building.',
        translation: 'Mọi người trong tòa nhà này đều biết cô ấy.',
      },
      {
        formula: 'V + me / you / him / her / it / us / them',
        explanation:
          'Đại từ tân ngữ đứng ngay sau ngoại động từ để tránh lặp lại danh từ đã biết.',
        example: 'Please call me after the presentation.',
        translation: 'Vui lòng gọi cho tôi sau buổi thuyết trình.',
      },
      {
        formula: 'Giới từ (to, for, with, about) + tân ngữ',
        explanation:
          'Sau giới từ luôn dùng đại từ tân ngữ (with us, for him, to them), không dùng I, he, she, we, they.',
        example: 'Wait for us at the main gate.',
        translation: 'Hãy đợi chúng tôi ở cổng chính.',
      },
    ],
  },
  'wh-questions': {
    englishTopic: 'Questions with what, where, when, why, who, how',
    patterns: [
      {
        formula: 'what · where · when · why · who · how',
        explanation:
          'Chọn đúng từ để hỏi theo thông tin cần biết: cái gì (what), ở đâu (where), khi nào (when), tại sao (why), ai (who), thế nào (how).',
        example: 'Where is the nearest metro station?',
        translation: 'Ga tàu điện ngầm gần nhất ở đâu?',
      },
      {
        formula: 'Từ để hỏi + am / is / are + S…?',
        explanation:
          'Khi hỏi với động từ to be, đặt từ để hỏi ở đầu câu rồi tới am/is/are + chủ ngữ.',
        example: 'Why is the front door closed?',
        translation: 'Tại sao cửa chính lại đóng vậy?',
      },
      {
        formula: 'Từ để hỏi + do / does + S + V…?',
        explanation:
          'Với động từ thường ở hiện tại đơn, nhớ kẹp trợ động từ do hoặc does vào giữa từ để hỏi và chủ ngữ.',
        example: 'When do the shops open on Sunday?',
        translation: 'Các cửa hàng mở cửa lúc mấy giờ vào Chủ nhật?',
      },
      {
        formula: 'What time / What colour / What kind of + N',
        explanation:
          'Có thể ghép What với một danh từ (time, colour, size, kind of...) để hỏi cụ thể hơn.',
        example: 'What time does the workshop begin?',
        translation: 'Hội thảo bắt đầu lúc mấy giờ?',
      },
      {
        formula: 'Who + V-s/es (hỏi chủ ngữ)',
        explanation:
          'Khi Who làm chủ ngữ cần tìm (Ai làm việc gì?), không dùng do/does mà chia trực tiếp động từ số ít.',
        example: 'Who manages the marketing team?',
        translation: 'Ai quản lý đội ngũ tiếp thị vậy?',
      },
    ],
  },
  'have-got': {
    englishTopic: 'Talking about possession with have got',
    patterns: [
      {
        formula: 'S + have got / has got + N',
        explanation:
          'Dùng have got (I/you/we/they) hoặc has got (he/she/it) để nói mình có, sở hữu hoặc mắc bệnh gì (tương tự have).',
        example: 'Our office has got a new coffee machine.',
        translation: 'Văn phòng chúng tôi có một máy pha cà phê mới.',
      },
      {
        formula: "Viết gọn: 've got · 's got",
        explanation:
          "Trong giao tiếp thường ngày, have got rút gọn thành 've got, còn has got thành 's got.",
        example: "I've got two tickets for tonight.",
        translation: 'Tôi có hai vé cho tối nay.',
      },
      {
        formula: "Phủ định: haven't got / hasn't got",
        explanation:
          "Đặt not ngay sau have/has tạo thành haven't got hoặc hasn't got (không dùng don't/doesn't ở đây).",
        example: "He hasn't got enough time today.",
        translation: 'Hôm nay anh ấy không có đủ thời gian.',
      },
      {
        formula: 'Have / Has + S + got + …?',
        explanation:
          'Đặt Have hoặc Has lên đầu câu để hỏi ai đó có thứ gì không.',
        example: 'Have you got a pen I can borrow?',
        translation: 'Bạn có cây bút nào cho tôi mượn được không?',
      },
      {
        formula: "Yes, S + have / has · No, S + haven't / hasn't",
        explanation:
          'Khi trả lời ngắn cho câu hỏi Have... got?, chỉ lặp lại have/has và lược bỏ got.',
        example: 'Has she got the keys? — Yes, she has.',
        translation: 'Cô ấy có giữ chìa khóa không? — Có, cô ấy giữ đấy.',
      },
    ],
  },
  'countable-uncountable': {
    englishTopic: 'Countable and uncountable nouns',
    patterns: [
      {
        formula: 'water · milk · bread · rice · money',
        explanation:
          'Danh từ không đếm được chỉ chất lỏng, đồ ăn dạng khối, tiền bạc... không đứng sau a/an và không thêm -s.',
        example: 'There is cold water in the fridge.',
        translation: 'Có nước lạnh ở trong tủ lạnh.',
      },
      {
        formula: 'information · advice · music · work · luggage',
        explanation:
          'Một số danh từ trừu tượng như information, advice, luggage, news trong tiếng Anh là danh từ KHÔNG đếm được (không viết informations).',
        example: 'The website gives useful information.',
        translation: 'Trang web cung cấp những thông tin hữu ích.',
      },
      {
        formula: 'N không đếm được + động từ số ít (is)',
        explanation:
          'Danh từ không đếm được luôn đi với động từ chia số ít như is, has, makes.',
        example: 'The music is too loud in here.',
        translation: 'Nhạc ở trong này to quá.',
      },
      {
        formula: 'a glass / cup / bottle / slice + of + N',
        explanation:
          'Muốn đếm danh từ không đếm được, ta đếm qua đơn vị đựng hoặc phần cắt (a cup of tea, two bottles of water).',
        example: 'Would you like a cup of coffee?',
        translation: 'Bạn có muốn một tách cà phê không?',
      },
      {
        formula: 'a piece of advice / information / news',
        explanation:
          'Với các danh từ không đếm được trừu tượng, dùng "a piece of..." để chỉ một mẩu thông tin hay một lời khuyên.',
        example: 'Let me give you a piece of advice.',
        translation: 'Để tôi cho bạn một lời khuyên nhé.',
      },
    ],
  },
  'some-any-no': {
    englishTopic: 'Quantifiers: some, any, no',
    patterns: [
      {
        formula: 'some + N không đếm được / N số nhiều (câu khẳng định)',
        explanation:
          'Dùng some trong câu khẳng định với nghĩa "một ít, một vài" hoặc trong lời mời/yêu cầu lịch sự.',
        example: 'There is some milk in the fridge.',
        translation: 'Có một ít sữa trong tủ lạnh.',
      },
      {
        formula: "any + N (câu phủ định: isn't / aren't / don't + V + any)",
        explanation:
          'Trong câu phủ định, thay some bằng any để diễn đạt "không có chút nào".',
        example: "We don't have any questions now.",
        translation: 'Hiện tại chúng tôi không có câu hỏi nào.',
      },
      {
        formula: 'Is there any…? / Are there any…? (câu hỏi)',
        explanation:
          'Dùng any trong câu hỏi thông thường để hỏi xem có chút nào hoặc có cái nào không.',
        example: 'Are there any messages for me?',
        translation: 'Có tin nhắn nào cho tôi không?',
      },
      {
        formula: 'no + N = not + any + N',
        explanation:
          'Có thể dùng no ngay trước danh từ đi kèm động từ ở thể khẳng định (tránh hai lần phủ định).',
        example: 'There is no ink left in the printer.',
        translation: 'Không còn mực trong máy in nữa.',
      },
    ],
  },
  'how-much-many': {
    englishTopic: 'Questions with how old, how much, how many',
    patterns: [
      {
        formula: 'How old / tall / far / long + be + S?',
        explanation:
          'Ghép How với tính từ để hỏi tuổi, chiều cao, khoảng cách hay độ dài thời gian.',
        example: 'How old is your younger brother?',
        translation: 'Em trai của bạn bao nhiêu tuổi rồi?',
      },
      {
        formula: 'How many + N số nhiều…?',
        explanation:
          'Dùng How many đi liền danh từ đếm được số nhiều để hỏi số lượng (bao nhiêu cái/người).',
        example: 'How many people attend the class?',
        translation: 'Có bao nhiêu người tham gia lớp học?',
      },
      {
        formula: 'How much + N không đếm được…?',
        explanation:
          'Dùng How much đi với danh từ không đếm được (time, water, money, sugar) để hỏi lượng.',
        example: 'How much time do we have left?',
        translation: 'Chúng ta còn lại bao nhiêu thời gian?',
      },
      {
        formula: 'How much + is / are + S? (hỏi giá tiền)',
        explanation:
          'Để hỏi giá cả món đồ, dùng trực tiếp How much is + vật số ít hoặc How much are + vật số nhiều.',
        example: 'How much is this notebook?',
        translation: 'Quyển sổ tay này giá bao nhiêu vậy?',
      },
    ],
  },
  conjunctions: {
    englishTopic: 'Joining clauses: and, but, or, so, because',
    patterns: [
      {
        formula: 'Mệnh đề + and / but / or + Mệnh đề',
        explanation:
          'Dùng and để nối hai ý cùng chiều, but để nối hai ý đối lập, và or để đưa ra lựa chọn.',
        example: 'The room is small, but it is very bright.',
        translation: 'Căn phòng nhỏ, nhưng rất sáng sủa.',
      },
      {
        formula: 'because + lý do / nguyên nhân',
        explanation:
          'Because đứng trước mệnh đề giải thích nguyên nhân (vì, bởi vì).',
        example: 'I stayed late because I had a report to finish.',
        translation: 'Tôi ở lại muộn vì phải hoàn thành bản báo cáo.',
      },
      {
        formula: 'Mệnh đề (nguyên nhân), so + kết quả',
        explanation:
          'So đứng trước mệnh đề nêu kết quả hoặc hành động kéo theo (vì vậy, cho nên).',
        example: 'It started to rain, so we took a taxi.',
        translation: 'Trời bắt đầu mưa, vì vậy chúng tôi đi taxi.',
      },
      {
        formula: 'Because + lý do, kết quả (đầu câu có dấu phẩy)',
        explanation:
          'Có thể đưa mệnh đề Because lên đầu câu, nhớ ngăn cách với vế kết quả bằng dấu phẩy.',
        example: 'Because the train was delayed, he missed the opening.',
        translation: 'Vì chuyến tàu bị trễ nên anh ấy lỡ phần mở đầu.',
      },
      {
        formula: 'Không dùng cả because và so trong cùng một câu',
        explanation:
          'Trong tiếng Anh chỉ chọn một trong hai từ nối: hoặc dùng because, hoặc dùng so (khác tiếng Việt hay nói "vì... nên...").',
        example: 'Because I was tired, I went to bed early.',
        translation: 'Vì mệt nên tôi đi ngủ sớm.',
      },
    ],
  },
  imperatives: {
    englishTopic: 'Imperatives and suggestions with Let’s',
    patterns: [
      {
        formula: 'V (nguyên mẫu) + … · Be + Adj',
        explanation:
          'Câu mệnh lệnh yêu cầu hay hướng dẫn bắt đầu thẳng bằng động từ nguyên mẫu, bỏ chủ ngữ you.',
        example: 'Open your book to page twelve.',
        translation: 'Hãy mở sách của bạn ra trang mười hai.',
      },
      {
        formula: "Don't + V · Do not + V",
        explanation:
          "Để khuyên đừng làm gì, đặt Don't (hoặc Do not ở biển báo trang trọng) ngay đầu câu.",
        example: "Don't forget to lock the front door.",
        translation: 'Đừng quên khóa cửa chính nhé.',
      },
      {
        formula: 'Please + V / V + …, please',
        explanation:
          'Thêm please ở đầu câu hoặc cuối câu (sau dấu phẩy) để câu yêu cầu lịch sự, nhẹ nhàng hơn.',
        example: 'Please sign your name at the bottom.',
        translation: 'Vui lòng ký tên của bạn ở phía dưới.',
      },
      {
        formula: "Let's + V · Let's not + V",
        explanation:
          "Dùng Let's (= Let us) để rủ cả nhóm cùng làm việc gì, và Let's not + V để rủ đừng làm gì.",
        example: "Let's take a short break now.",
        translation: 'Chúng ta cùng nghỉ giải lao một lát nhé.',
      },
    ],
  },
  'can-cannot': {
    englishTopic: "Modal verb can / can't",
    patterns: [
      {
        formula: 'S + can + V (nguyên mẫu)',
        explanation:
          'Can đứng giống hệt cho mọi chủ ngữ (không thêm -s với he/she/it) và theo sau là động từ nguyên mẫu không to.',
        example: 'She can speak three languages.',
        translation: 'Cô ấy có thể nói ba thứ tiếng.',
      },
      {
        formula: "S + can't / cannot + V",
        explanation:
          "Phủ định viết liền thành cannot hoặc rút gọn can't (không dùng don't can).",
        example: "I can't hear you clearly on the phone.",
        translation: 'Tôi không thể nghe rõ bạn nói qua điện thoại.',
      },
      {
        formula: 'Can + S + V…? (hỏi khả năng)',
        explanation:
          'Đưa Can lên trước chủ ngữ để hỏi ai đó có biết làm hay làm được việc gì không.',
        example: 'Can you drive a car?',
        translation: 'Bạn có biết lái ô tô không?',
      },
      {
        formula: "Yes, S + can · No, S + can't",
        explanation:
          "Trả lời ngắn cho câu hỏi Can chỉ cần Yes + chủ ngữ + can hoặc No + chủ ngữ + can't.",
        example: 'Can Minh swim? — Yes, he can.',
        translation: 'Minh có biết bơi không? — Có, anh ấy biết.',
      },
      {
        formula: 'Can I + V…? (xin phép)',
        explanation:
          'Dùng Can I...? để xin phép làm điều gì hoặc đề nghị giúp người khác.',
        example: 'Can I sit here?',
        translation: 'Tôi ngồi ở đây được không?',
      },
      {
        formula: 'Can you + V…? (nhờ vả)',
        explanation:
          'Dùng Can you...? để nhờ ai đó làm giúp việc gì một cách tự nhiên.',
        example: 'Can you send me the updated file?',
        translation: 'Bạn gửi cho tôi tệp đã cập nhật được không?',
      },
      {
        formula: 'Can + S + V + or + V?',
        explanation:
          'Có thể dùng câu hỏi lựa chọn với or, trả lời thẳng bằng một phương án thay vì Yes/No.',
        example: 'Can we meet today or tomorrow?',
        translation: 'Chúng ta có thể gặp nhau hôm nay hay ngày mai?',
      },
      {
        formula: 'can / can’t + hear, see, smell, feel',
        explanation:
          'Với các động từ giác quan (hear, see, feel), tiếng Anh hay dùng can để nói trạng thái ngay lúc nói.',
        example: 'I can see the park from my desk.',
        translation: 'Tôi có thể nhìn thấy công viên từ bàn làm việc.',
      },
    ],
  },
  'present-continuous': {
    englishTopic: 'Present continuous: forms and spelling',
    patterns: [
      {
        formula: 'S + am / is / are + V-ing',
        explanation:
          'Thì hiện tại tiếp diễn được tạo thành từ động từ to be (am/is/are) cộng động từ đuôi -ing.',
        example: 'They are preparing the presentation.',
        translation: 'Họ đang chuẩn bị bài thuyết trình.',
      },
      {
        formula: "I'm / he's / she's / you're / we're / they're + V-ing",
        explanation:
          'Trong hội thoại, thường rút gọn chủ ngữ đại từ với to be trước khi nối với V-ing.',
        example: "She's talking to a client right now.",
        translation: 'Ngay lúc này cô ấy đang nói chuyện với khách hàng.',
      },
      {
        formula: 'Bỏ -e câm trước -ing (make → making)',
        explanation:
          'Động từ tận cùng bằng một chữ -e thì bỏ -e rồi thêm -ing (write → writing, come → coming).',
        example: 'I am writing an email to HR.',
        translation: 'Tôi đang viết một email gửi phòng Nhân sự.',
      },
      {
        formula: 'Gấp đôi phụ âm cuối (sit → sitting, run → running)',
        explanation:
          'Động từ 1 âm tiết kết thúc bằng 1 nguyên âm + 1 phụ âm (trừ w, x, y) thì nhân đôi phụ âm cuối trước khi thêm -ing.',
        example: 'Everyone is sitting in Room 204.',
        translation: 'Mọi người đang ngồi trong phòng 204.',
      },
      {
        formula: 'ie → y + ing (lie → lying)',
        explanation:
          'Các động từ kết thúc bằng -ie như lie, die, tie đổi -ie thành -y rồi thêm -ing.',
        example: 'The cat is lying on the sofa.',
        translation: 'Con mèo đang nằm trên ghế sô-pha.',
      },
      {
        formula: "S + am not / isn't / aren't + V-ing",
        explanation:
          'Câu phủ định đặt not ngay sau am, is hoặc are và giữ nguyên dạng V-ing.',
        example: "He isn't wearing his glasses today.",
        translation: 'Hôm nay anh ấy không đeo kính.',
      },
      {
        formula: 'Am / Is / Are + S + V-ing?',
        explanation:
          'Đưa am, is hoặc are lên đầu câu để đặt câu hỏi đang làm gì ngay lúc này.',
        example: 'Are you waiting for the elevator?',
        translation: 'Bạn đang đợi thang máy à?',
      },
      {
        formula: "Yes, S + am / is / are · No, S + 'm not / isn't / aren't",
        explanation:
          'Trả lời ngắn chỉ dùng am/is/are, không lặp lại V-ing.',
        example: 'Is it raining outside? — No, it isn’t.',
        translation: 'Ngoài trời đang mưa à? — Không, không mưa đâu.',
      },
      {
        formula: 'Từ để hỏi + am / is / are + S + V-ing?',
        explanation:
          'Đặt What, Where, Who, Why trước am/is/are để hỏi chi tiết hành động đang diễn ra.',
        example: 'What are you working on?',
        translation: 'Bạn đang làm việc gì thế?',
      },
    ],
  },
  'continuous-vs-simple': {
    englishTopic: 'Present continuous vs. present simple',
    patterns: [
      {
        formula: 'Hiện tại tiếp diễn: đang xảy ra ngay lúc nói',
        explanation:
          'Dùng am/is/are + V-ing khi hành động đang diễn ra ngay tại khoảnh khắc nói hoặc xung quanh hôm nay.',
        example: "I'm working on the budget report now.",
        translation: 'Bây giờ tôi đang làm báo cáo ngân sách.',
      },
      {
        formula: 'Dấu hiệu tiếp diễn: now · at the moment · today',
        explanation:
          'Các trạng từ thời gian chỉ ngay bây giờ hay tạm thời trong ngày thường đi với hiện tại tiếp diễn.',
        example: 'She is working from home today.',
        translation: 'Hôm nay cô ấy làm việc tại nhà.',
      },
      {
        formula: 'Mệnh lệnh chú ý: Look! · Listen!',
        explanation:
          'Sau lời nhắc Look! hoặc Listen! thường tả cảnh đang xảy ra ngay trước mắt bằng thì tiếp diễn.',
        example: 'Look! The bus is arriving.',
        translation: 'Nhìn kìa! Xe buýt đang tới rồi.',
      },
      {
        formula: 'Hiện tại đơn: thói quen và lịch lặp lại',
        explanation:
          'Dùng hiện tại đơn khi việc đó lặp đi lặp lại thường xuyên (every day, usually, on Mondays).',
        example: 'I usually start work at 8:30.',
        translation: 'Tôi thường bắt đầu làm việc lúc 8 giờ 30.',
      },
      {
        formula: 'So sánh: tạm thời vs. lâu dài',
        explanation:
          'Live / work lâu dài dùng hiện tại đơn; ở tạm vài tuần hay làm tạm tuần này dùng hiện tại tiếp diễn.',
        example: 'He lives in Hanoi, but he is staying in Hue this week.',
        translation: 'Anh ấy sống ở Hà Nội, nhưng tuần này đang ở Huế.',
      },
      {
        formula: 'Không dùng tiếp diễn với động từ biết/thích/hiểu',
        explanation:
          'Các động từ trạng thái (know, like, love, want, need, understand) luôn chia hiện tại đơn, không thêm -ing.',
        example: 'I know the answer now.',
        translation: 'Bây giờ tôi biết câu trả lời rồi.',
      },
      {
        formula: 'have: sở hữu (đơn) vs. hoạt động (tiếp diễn)',
        explanation:
          'Mang nghĩa "có/sở hữu" dùng hiện tại đơn (I have a car); mang nghĩa ăn uống/họp hành dùng được tiếp diễn (having lunch).',
        example: 'They are having lunch in the canteen.',
        translation: 'Họ đang ăn trưa ở căng-tin.',
      },
      {
        formula: 'What do you do? (nghề nghiệp) vs. What are you doing? (đang làm gì)',
        explanation:
          'Phân biệt hai câu hỏi rất dễ nhầm: hỏi nghề nghiệp dùng hiện tại đơn, hỏi hành động lúc này dùng tiếp diễn.',
        example: 'What does he do? — He is a designer.',
        translation: 'Anh ấy làm nghề gì? — Anh ấy là nhà thiết kế.',
      },
    ],
  },
  'like-ing': {
    englishTopic: 'Verbs of liking + -ing',
    patterns: [
      {
        formula: 'like / love / enjoy / hate + V-ing',
        explanation:
          'Khi nói thích hoặc ghét làm hoạt động nào đó, đặt động từ ở dạng -ing ngay sau like, love, enjoy, hate.',
        example: 'I enjoy reading novels before bed.',
        translation: 'Tôi thích đọc tiểu thuyết trước khi đi ngủ.',
      },
      {
        formula: "S + don't / doesn't + like / love / enjoy + V-ing",
        explanation:
          'Câu phủ định vẫn giữ nguyên V-ing phía sau, chỉ thêm don\'t hoặc doesn\'t trước động từ chính.',
        example: "She doesn't like waiting in traffic.",
        translation: 'Cô ấy không thích chờ đợi khi kẹt xe.',
      },
      {
        formula: 'Do / Does + S + like / enjoy + V-ing?',
        explanation:
          'Hỏi về sở thích hoạt động bằng Do/Does và giữ động từ theo sau ở dạng -ing.',
        example: 'Do you like working in a team?',
        translation: 'Bạn có thích làm việc theo nhóm không?',
      },
      {
        formula: 'love / like + V-ing + very much / a lot',
        explanation:
          'Cụm nhấn mạnh mức độ thích (a lot, very much) đặt ở cuối câu chứ không đặt giữa động từ và tân ngữ.',
        example: 'They love travelling by train a lot.',
        translation: 'Họ rất thích đi du lịch bằng tàu hỏa.',
      },
    ],
  },
  'would-like': {
    englishTopic: 'Polite offers and requests with would like',
    patterns: [
      {
        formula: 'S + would like + N',
        explanation:
          'Dùng would like + danh từ để gọi món hay nói điều mình muốn một cách lịch sự hơn want.',
        example: 'I would like a glass of orange juice, please.',
        translation: 'Cho tôi một ly nước cam nhé.',
      },
      {
        formula: 'S + would like + to V',
        explanation:
          'Khi theo sau là động từ chỉ hành động, dùng would like + to V (nguyên mẫu có to).',
        example: 'We would like to book two rooms.',
        translation: 'Chúng tôi muốn đặt hai phòng.',
      },
      {
        formula: "Viết gọn: I'd / he'd / she'd / we'd / they'd like",
        explanation:
          "Khi nói chuyện, rút gọn would thành 'd gắn liền với đại từ.",
        example: "I'd like to speak with Ms Hoa.",
        translation: 'Tôi muốn nói chuyện với cô Hoa.',
      },
      {
        formula: 'Would you like + N / to V?',
        explanation:
          'Dùng Would you like...? để mời ai đó đồ ăn, thức uống hoặc mời cùng tham gia hoạt động.',
        example: 'Would you like to join us for dinner?',
        translation: 'Bạn có muốn ăn tối cùng chúng tôi không?',
      },
      {
        formula: 'Yes, please · No, thank you',
        explanation:
          'Trả lời lời mời lịch sự bằng "Yes, please" (hoặc "I\'d love to") nếu đồng ý và "No, thank you" nếu từ chối.',
        example: 'Would you like some tea? — Yes, please.',
        translation: 'Bạn dùng chút trà nhé? — Vâng, làm ơn cho tôi xin.',
      },
    ],
  },
  'past-be': {
    englishTopic: 'Past simple of be: was, were',
    patterns: [
      {
        formula: 'I / he / she / it + was',
        explanation:
          'Ở thì quá khứ đơn, am và is cùng đổi thành was (dùng cho I, he, she, it và danh từ số ít).',
        example: 'I was in Da Nang last month.',
        translation: 'Tháng trước tôi đã ở Đà Nẵng.',
      },
      {
        formula: 'you / we / they + were',
        explanation:
          'Với you, we, they và danh từ số nhiều, are đổi thành were.',
        example: 'The guests were very pleased with the service.',
        translation: 'Các vị khách đã rất hài lòng với dịch vụ.',
      },
      {
        formula: 'yesterday · last + N · khoảng thời gian + ago',
        explanation:
          'Các cụm mốc thời gian đã qua (yesterday, last week, two days ago) thường đi cùng quá khứ đơn.',
        example: 'Our office was closed two days ago.',
        translation: 'Văn phòng chúng tôi đã đóng cửa hai ngày trước.',
      },
      {
        formula: "wasn't / weren't · Was / Were + S…?",
        explanation:
          "Phủ định viết gọn wasn't / weren't; câu hỏi đưa Was / Were lên trước chủ ngữ.",
        example: 'Were you busy yesterday afternoon?',
        translation: 'Chiều hôm qua bạn có bận không?',
      },
      {
        formula: 'S + was / were born + in / on…',
        explanation:
          'Khi nói nơi sinh hay ngày tháng năm sinh luôn dùng quá khứ bị động was/were born.',
        example: 'She was born in 1998.',
        translation: 'Cô ấy sinh năm 1998.',
      },
    ],
  },
  'past-simple-positive': {
    englishTopic: 'Past simple positive: regular and irregular verbs',
    patterns: [
      {
        formula: 'S + V-ed (động từ có quy tắc)',
        explanation:
          'Phần lớn động từ tạo dạng quá khứ bằng cách thêm -ed vào sau động từ gốc (dùng chung cho mọi chủ ngữ).',
        example: 'We worked on the slides until five.',
        translation: 'Chúng tôi đã làm bộ trang chiếu đến năm giờ.',
      },
      {
        formula: 'like → liked · move → moved (tận cùng -e)',
        explanation:
          'Động từ đã kết thúc sẵn bằng -e thì chỉ cần thêm -d.',
        example: 'They moved to a bigger building.',
        translation: 'Họ đã chuyển sang một tòa nhà lớn hơn.',
      },
      {
        formula: 'phụ âm + y → -ied (study → studied)',
        explanation:
          'Động từ tận cùng phụ âm + y đổi y thành i rồi thêm -ed (còn nguyên âm + y như play thì vẫn giữ played).',
        example: 'He studied accounting at college.',
        translation: 'Anh ấy đã học kế toán ở trường đại học.',
      },
      {
        formula: 'stop → stopped · plan → planned',
        explanation:
          'Động từ 1 âm tiết kết thúc bằng 1 nguyên âm + 1 phụ âm thì gấp đôi phụ âm cuối trước khi thêm -ed.',
        example: 'The train stopped at every station.',
        translation: 'Chuyến tàu đã dừng ở mọi nhà ga.',
      },
      {
        formula: 'yesterday · last … · … ago · in + năm cũ',
        explanation:
          'Các dấu hiệu thời gian đã chấm dứt hoàn toàn trong quá khứ luôn đi với động từ V-ed/V2.',
        example: 'I joined the company three years ago.',
        translation: 'Tôi đã gia nhập công ty cách đây ba năm.',
      },
      {
        formula: 'go → went · come → came',
        explanation:
          'Các động từ bất quy tắc đổi hẳn hình thức khi sang quá khứ, cần nhớ theo cặp.',
        example: 'She went to Singapore on Monday.',
        translation: 'Cô ấy đã đi Singapore vào thứ Hai.',
      },
      {
        formula: 'have → had · do → did · make → made',
        explanation:
          'Bộ ba động từ tần suất cao had, did, made dùng giống hệt nhau cho cả số ít và số nhiều.',
        example: 'We had a quick meeting after lunch.',
        translation: 'Chúng tôi đã họp nhanh sau bữa trưa.',
      },
      {
        formula: 'see → saw · meet → met · speak → spoke',
        explanation:
          'Nhóm động từ giao tiếp, gặp gỡ bất quy tắc rất hay gặp trong đề TOEIC.',
        example: 'I met Mr Tan at the conference.',
        translation: 'Tôi đã gặp ông Tân tại hội nghị.',
      },
      {
        formula: 'get → got · send → sent · write → wrote',
        explanation:
          'Nhóm động từ gửi nhận thư từ, tin nhắn bất quy tắc.',
        example: 'He sent the invoice this morning.',
        translation: 'Anh ấy đã gửi hóa đơn sáng nay.',
      },
      {
        formula: 'buy → bought · pay → paid · take → took',
        explanation:
          'Nhóm động từ mua bán, thanh toán bất quy tắc.',
        example: 'We bought two new monitors yesterday.',
        translation: 'Hôm qua chúng tôi đã mua hai màn hình mới.',
      },
    ],
  },
  'past-simple-questions': {
    englishTopic: 'Past simple: negative, questions, and narrative',
    patterns: [
      {
        formula: "S + didn't + V (nguyên mẫu)",
        explanation:
          "Câu phủ định quá khứ đơn dùng didn't cho mọi chủ ngữ và đưa động từ chính về nguyên mẫu (không chia V-ed/V2 nữa).",
        example: "I didn't receive your email yesterday.",
        translation: 'Hôm qua tôi không nhận được email của bạn.',
      },
      {
        formula: 'Did + S + V (nguyên mẫu)…?',
        explanation:
          'Đặt Did ở đầu câu và giữ nguyên động từ ở dạng gốc để hỏi về việc đã xảy ra.',
        example: 'Did you check the attachment?',
        translation: 'Bạn đã kiểm tra tệp đính kèm chưa?',
      },
      {
        formula: "Yes, S + did · No, S + didn't",
        explanation:
          "Câu trả lời ngắn chỉ lặp lại did hoặc didn't theo đúng chủ ngữ.",
        example: "Did she finish the draft? — No, she didn't.",
        translation: 'Cô ấy đã viết xong bản nháp chưa? — Chưa, cô ấy chưa xong.',
      },
      {
        formula: 'Từ để hỏi + did + S + V…?',
        explanation:
          'Kẹp did vào giữa từ để hỏi (What, Where, When, Why, How) và chủ ngữ.',
        example: 'Where did you buy this keyboard?',
        translation: 'Bạn mua chiếc bàn phím này ở đâu thế?',
      },
      {
        formula: 'What time / When did + S + V?',
        explanation:
          'Hỏi một sự kiện đã diễn ra vào lúc nào hoặc ngày nào trong quá khứ.',
        example: 'What time did the flight land?',
        translation: 'Chuyến bay đã hạ cánh lúc mấy giờ?',
      },
      {
        formula: 'First, S + V2. Then, S + V2.',
        explanation:
          'Khi kể chuỗi sự việc nối tiếp nhau trong quá khứ, chia lần lượt các động từ ở quá khứ đơn.',
        example: 'First, I printed the form. Then, I signed it.',
        translation: 'Đầu tiên tôi in mẫu đơn. Sau đó tôi ký vào đó.',
      },
      {
        formula: 'Who + V2 / V-ed? (hỏi chủ ngữ quá khứ)',
        explanation:
          'Khi Who làm chủ ngữ cần tìm ("Ai đã làm gì?"), chia thẳng động từ quá khứ mà không dùng did.',
        example: 'Who booked the conference room?',
        translation: 'Ai đã đặt phòng hội thảo vậy?',
      },
      {
        formula: "Phân biệt didn't (V thường) vs. wasn't / weren't (be)",
        explanation:
          "Với động từ thường dùng didn't + V; với danh từ/tính từ/nơi chốn dùng wasn't/weren't (không nói didn't be).",
        example: "The report wasn't ready, so we didn't send it.",
        translation: 'Bản báo cáo chưa sẵn sàng nên chúng tôi đã không gửi nó.',
      },
    ],
  },
  'going-to': {
    englishTopic: 'Future plans and predictions: be going to',
    patterns: [
      {
        formula: 'S + am / is / are going to + V',
        explanation:
          'Cấu trúc be going to + động từ nguyên mẫu dùng để nói dự định trong tương lai. Nhớ chia am/is/are theo chủ ngữ.',
        example: 'I am going to start a new course next week.',
        translation: 'Tuần tới tôi sẽ bắt đầu một khóa học mới.',
      },
      {
        formula: "I'm / he's / we're + going to + V",
        explanation:
          'Rút gọn chủ ngữ với am/is/are giúp câu nói tự nhiên hơn khi trao đổi kế hoạch.',
        example: "We're going to launch the app in July.",
        translation: 'Chúng tôi dự định ra mắt ứng dụng vào tháng Bảy.',
      },
      {
        formula: 'Dự định đã quyết định từ trước',
        explanation:
          'Dùng be going to khi bạn đã suy nghĩ và có kế hoạch từ trước lúc nói.',
        example: 'She is going to visit Tokyo this autumn.',
        translation: 'Cô ấy dự định đi thăm Tokyo vào mùa thu này.',
      },
      {
        formula: 'Dự đoán dựa vào dấu hiệu trước mắt',
        explanation:
          'Khi thấy bằng chứng rõ ràng ngay hiện tại (mây đen, xe đông, trễ giờ), dùng be going to để dự đoán sắp xảy ra.',
        example: 'Look at those dark clouds. It is going to rain.',
        translation: 'Nhìn những đám mây đen kìa. Trời sắp mưa rồi.',
      },
      {
        formula: "S + am not / isn't / aren't going to + V",
        explanation:
          'Câu phủ định đặt not sau am/is/are để nói sẽ không làm gì theo kế hoạch.',
        example: "They aren't going to open a branch here.",
        translation: 'Họ sẽ không mở chi nhánh ở đây đâu.',
      },
      {
        formula: 'Am / Is / Are + S + going to + V?',
        explanation:
          'Đảo am/is/are lên trước chủ ngữ để hỏi về dự định của người khác.',
        example: 'Are you going to attend the workshop?',
        translation: 'Bạn có định tham dự hội thảo không?',
      },
      {
        formula: "Yes, S + am / is / are · No, S + 'm not / isn't / aren't",
        explanation:
          'Trả lời ngắn chỉ giữ lại am/is/are tương ứng với chủ ngữ.',
        example: 'Is Nam going to join us? — Yes, he is.',
        translation: 'Nam có định tham gia cùng tụi mình không? — Có chứ.',
      },
      {
        formula: 'Từ để hỏi + am / is / are + S + going to + V?',
        explanation:
          'Hỏi chi tiết kế hoạch (ở đâu, khi nào, làm gì) với từ để hỏi đứng đầu câu.',
        example: 'What are we going to discuss tomorrow?',
        translation: 'Ngày mai chúng ta sẽ thảo luận chuyện gì vậy?',
      },
      {
        formula: 'going to + go / come (thường lược gọn thành be going)',
        explanation:
          'Với go hoặc come, có thể giữ going to go nhưng người bản xứ hay rút gọn thành be going/coming.',
        example: 'Are you going to the fair on Saturday?',
        translation: 'Thứ Bảy bạn có đi hội chợ không?',
      },
      {
        formula: 'this evening · tomorrow · next week / month / year',
        explanation:
          'Các cụm thời gian tương lai quen thuộc hay đi chung với be going to.',
        example: 'He is going to renew his contract next month.',
        translation: 'Tháng tới anh ấy sẽ gia hạn hợp đồng.',
      },
    ],
  },
  comparisons: {
    englishTopic: 'Comparatives and superlatives',
    patterns: [
      {
        formula: 'S + be + Adj-er + than + N',
        explanation:
          'Với tính từ ngắn (1 âm tiết), thêm -er + than để so sánh hơn giữa hai đối tượng.',
        example: 'This keyboard is lighter than the old one.',
        translation: 'Chiếc bàn phím này nhẹ hơn chiếc cũ.',
      },
      {
        formula: 'Gấp đôi phụ âm: big → bigger · hot → hotter',
        explanation:
          'Tính từ ngắn 1 nguyên âm + 1 phụ âm cuối thì nhân đôi phụ âm trước khi thêm -er hoặc -est.',
        example: 'Our new meeting room is bigger than Room A.',
        translation: 'Phòng họp mới của chúng tôi rộng hơn phòng A.',
      },
      {
        formula: 'phụ âm + y → -ier / -iest (happy → happier)',
        explanation:
          'Tính từ 2 âm tiết kết thúc bằng -y đổi thành -ier (so sánh hơn) và -iest (so sánh nhất).',
        example: 'The morning train is busier than the noon one.',
        translation: 'Chuyến tàu buổi sáng đông hơn chuyến buổi trưa.',
      },
      {
        formula: 'more + Adj dài + than · the most + Adj dài',
        explanation:
          'Với tính từ từ 2 âm tiết trở lên (không tận cùng -y), dùng more ... than hoặc the most ...',
        example: 'Train travel is more comfortable than driving.',
        translation: 'Đi tàu hỏa thoải mái hơn tự lái xe.',
      },
      {
        formula: 'Bất quy tắc: good → better / the best · bad → worse / the worst',
        explanation:
          'Ghi nhớ riêng cặp bất quy tắc good và bad vì không thêm -er/-est.',
        example: 'Today is the best day to start.',
        translation: 'Hôm nay là ngày tốt nhất để bắt đầu.',
      },
      {
        formula: 'S + be + the + Adj-est',
        explanation:
          'So sánh nhất cho tính từ ngắn luôn có mạo từ the đứng trước Adj-est.',
        example: 'Mount Fansipan is the highest peak in Vietnam.',
        translation: 'Đỉnh Fansipan là ngọn núi cao nhất Việt Nam.',
      },
      {
        formula: 'the + Adj-est / most Adj + in + địa điểm/nhóm',
        explanation:
          'Khi nêu phạm vi không gian hay tập thể (in the office, in the class, in Vietnam), dùng giới từ in.',
        example: 'She is the fastest typist in our office.',
        translation: 'Cô ấy là người đánh máy nhanh nhất trong văn phòng.',
      },
      {
        formula: 'the + Adj-est / most Adj + of + all / nhóm số nhiều',
        explanation:
          'Khi nêu tập hợp cụ thể các vật/người hoặc khoảng thời gian (of the three, of all), dùng giới từ of.',
        example: 'This option is the cheapest of all.',
        translation: 'Lựa chọn này là rẻ nhất trong tất cả.',
      },
    ],
  },
};
