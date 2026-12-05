import type { Word } from './content';

const examples: Record<string, [string, string, string]> = {
  "neighbor": [
    "/ˈneɪ.bər/",
    "My neighbor has a small garden.",
    "Hàng xóm của tôi có một khu vườn nhỏ."
  ],
  "guest": [
    "/ɡest/",
    "Our guest arrived early.",
    "Vị khách của chúng tôi đến sớm."
  ],
  "friend": [
    "/frend/",
    "My friend studies English every day.",
    "Bạn của tôi học tiếng Anh mỗi ngày."
  ],
  "hobby": [
    "",
    "Reading is my favorite hobby.",
    "Đọc sách là sở thích yêu thích của tôi."
  ],
  "guitar": [
    "",
    "She plays the guitar after school.",
    "Cô ấy chơi ghi-ta sau giờ học."
  ],
  "joy": [
    "",
    "Music brings me joy.",
    "Âm nhạc mang lại niềm vui cho tôi."
  ],
  "price": [
    "",
    "The price includes breakfast.",
    "Giá đã bao gồm bữa sáng."
  ],
  "receipt": [
    "",
    "Please keep your receipt.",
    "Vui lòng giữ biên lai."
  ],
  "cash": [
    "",
    "I paid in cash.",
    "Tôi đã trả bằng tiền mặt."
  ],
  "doctor": [
    "",
    "The doctor works at this hospital.",
    "Bác sĩ làm việc tại bệnh viện này."
  ],
  "heart": [
    "",
    "Exercise is good for your heart.",
    "Tập thể dục tốt cho tim của bạn."
  ],
  "exercise": [
    "",
    "This exercise is easy.",
    "Bài tập này dễ."
  ],
  "ticket": [
    "",
    "I bought a train ticket.",
    "Tôi đã mua vé tàu."
  ],
  "luggage": [
    "",
    "My luggage is heavy.",
    "Hành lý của tôi nặng."
  ],
  "station": [
    "",
    "Meet me at the station.",
    "Gặp tôi ở nhà ga."
  ],
  "bread": [
    "",
    "We buy fresh bread every morning.",
    "Chúng tôi mua bánh mì tươi mỗi sáng."
  ],
  "coffee": [
    "",
    "Would you like some coffee?",
    "Bạn có muốn uống cà phê không?"
  ],
  "meal": [
    "",
    "We shared a meal together.",
    "Chúng tôi đã dùng bữa cùng nhau."
  ],
  "errand": [
    "",
    "I have an errand to run.",
    "Tôi có một việc vặt cần làm."
  ],
  "routine": [
    "",
    "Walking is part of my daily routine.",
    "Đi bộ là một phần trong thói quen hằng ngày của tôi."
  ],
  "appointment": [
    "",
    "I have an appointment at ten.",
    "Tôi có cuộc hẹn lúc mười giờ."
  ],
  "kitchen": [
    "",
    "She is cooking in the kitchen.",
    "Cô ấy đang nấu ăn trong bếp."
  ],
  "parent": [
    "",
    "Every parent wants their child to be happy.",
    "Cha mẹ nào cũng muốn con mình hạnh phúc."
  ],
  "bedroom": [
    "",
    "My bedroom is upstairs.",
    "Phòng ngủ của tôi ở trên tầng."
  ],
  "message": [
    "",
    "Please send me a message.",
    "Hãy gửi cho tôi một tin nhắn."
  ],
  "screen": [
    "",
    "Look at the screen.",
    "Hãy nhìn vào màn hình."
  ],
  "keyboard": [
    "",
    "This keyboard is new.",
    "Bàn phím này mới."
  ],
  "sentence": [
    "",
    "Write a sentence in English.",
    "Hãy viết một câu bằng tiếng Anh."
  ],
  "verb": [
    "",
    "Find the verb in this sentence.",
    "Hãy tìm động từ trong câu này."
  ],
  "question": [
    "",
    "May I ask a question?",
    "Tôi có thể hỏi một câu không?"
  ],
  "hammer": [
    "",
    "He used a hammer to fix the chair.",
    "Anh ấy dùng búa để sửa ghế."
  ],
  "shelf": [
    "",
    "Put the book on the shelf.",
    "Đặt sách lên kệ."
  ],
  "ruler": [
    "",
    "Use a ruler to draw a straight line.",
    "Dùng thước để vẽ đường thẳng."
  ],
  "river": [
    "",
    "The river flows through our town.",
    "Dòng sông chảy qua thị trấn của chúng tôi."
  ],
  "sheep": [
    "",
    "The sheep are in the field.",
    "Những con cừu ở trên cánh đồng."
  ],
  "meadow": [
    "",
    "Flowers grow in the meadow.",
    "Hoa mọc trên đồng cỏ."
  ],
  "clock": [
    "",
    "The clock is on the wall.",
    "Đồng hồ ở trên tường."
  ],
  "schedule": [
    "",
    "Check the train schedule.",
    "Hãy kiểm tra lịch tàu."
  ],
  "minute": [
    "",
    "Please wait a minute.",
    "Vui lòng chờ một phút."
  ],
  "jacket": [
    "",
    "Take a jacket with you.",
    "Hãy mang theo áo khoác."
  ],
  "scarf": [
    "",
    "She wears a red scarf.",
    "Cô ấy quàng khăn đỏ."
  ],
  "shade": [
    "",
    "I like this shade of blue.",
    "Tôi thích sắc xanh này."
  ],
  "lesson": [
    "",
    "Our English lesson starts at nine.",
    "Bài học tiếng Anh của chúng tôi bắt đầu lúc chín giờ."
  ],
  "notebook": [
    "",
    "Write the word in your notebook.",
    "Hãy viết từ đó vào sổ tay."
  ],
  "classmate": [
    "",
    "My classmate helped me study.",
    "Bạn cùng lớp đã giúp tôi học bài."
  ]
};

export function sampleDetails(term: string): Pick<Word, 'ipa' | 'example' | 'translation'> {
  const [ipa, example, translation] = examples[term] ?? ['', '', ''];
  return { ipa, example, translation };
}
