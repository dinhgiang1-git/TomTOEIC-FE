# TomTOEIC frontend

Ứng dụng Next.js có lộ trình học, thẻ từ, trắc nghiệm, danh sách từ cần ôn và thư viện tài liệu.

- `app/` chứa các trang và bố cục.
- `components/` chứa giao diện dùng chung và các bước học.
- `lib/` chứa logic câu hỏi, tiến độ và client xác thực JWT của Spring Boot.
- `content/topics.json` chứa một bài mẫu Văn phòng với 4 từ và câu ví dụ tự soạn để thử luồng học. Trường `source` ghi xuất xứ và quyền sử dụng.
- `content/*.md` chứa bài hướng dẫn. Thư viện dẫn tới nguồn gốc của tài liệu bên ngoài.
- Sách, chủ đề và từ vựng lấy API Spring Boot. Khi đăng nhập, trạng thái đã thuộc/ôn tập và sổ tay cá nhân lưu trên backend. Khách vẫn có sổ tay cục bộ, công cụ nhập bảng tính và chia sẻ bằng hash riêng.
- Ngữ pháp và nghe–nhại/chép chính tả dùng nội dung mẫu tự soạn. Phát âm dùng giọng đọc của trình duyệt.
- `public/` chứa các tệp tải trực tiếp, gồm hình minh họa `so-tay.webp`.
- Itim dùng cho tiêu đề và được lưu cùng [giấy phép SIL OFL](public/fonts/OFL.txt).
- Giao diện dùng bảng màu Belish và bố cục từ frontend được cung cấp. Các mục học tập gọi luồng bài mẫu và tiến độ của Hello TOEIC.

Cần Node.js 20.9 trở lên. Chạy các lệnh từ thư mục chứa `package.json`:

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Mở `http://localhost:3000`. Bấm **Đăng nhập** trong menu để mở modal đăng nhập/đăng ký. Có thể đóng bằng nút ×, phím Esc hoặc bấm ngoài modal.

Sau đăng nhập, thanh bên hiển thị avatar, tên và email. Bấm thẻ này để mở menu Tài khoản, Cài đặt và Đăng xuất. Ảnh Google được backend lưu từ lần đăng nhập Google tiếp theo; tài khoản chưa có ảnh dùng logo dự án.

Bấm **Cài đặt** để mở modal chọn tiếng Việt/tiếng Anh cho menu và các nút tài khoản, giọng đọc ưu tiên nam/nữ, sáng/tối hoặc theo hệ thống, cùng kiểu Neo/Vẽ tay. Lựa chọn tự động lưu trên trình duyệt. Giọng nam/nữ được ưu tiên theo tên giọng mà thiết bị cung cấp; nếu không có sẽ dùng giọng tiếng Anh sẵn có. Nội dung bài học không đổi ngôn ngữ.

File `.env.local` dùng `NEXT_PUBLIC_API_URL=http://localhost:8080` để gọi [backend Spring Boot](https://github.com/dinhgiang1-git/TomTOEIC-BE). Cần chạy backend riêng để đăng nhập. Để bật Google, chỉ điền `GOOGLE_CLIENT_ID` trong `.env.local` của backend rồi khởi động lại backend; FE lấy Client ID công khai từ `GET /api/auth/providers` mỗi khi mở modal. Không cần cấu hình Client ID lần nữa trên FE. Không đưa secret hoặc mật khẩu vào các biến `NEXT_PUBLIC_*`.

`npm run typecheck` kiểm tra TypeScript; `npm run build` xuất website tĩnh vào `out/`. Xem [tích hợp API từ vựng](docs/vocabulary-api-integration.md) về route sách/chủ đề, tiến độ tài khoản, sổ tay, trạng thái lỗi và các phần chưa có API. Điểm bài luyện và dữ liệu khách vẫn lưu cục bộ; chat chưa có API.

## Kiến trúc Tailwind CSS & UI Primitives

- `styles/tokens.css`: Định nghĩa semantic tokens (`:root` và `.dark`) cho màu nền (`--app-paper`, `--app-surface`), chữ (`--app-ink`, `--app-ink-muted`, `--app-link`), trạng thái đáp án, font (`--app-font-ui`, `--app-font-reading`), layout, modal và motion.
- `styles/theme.css`: Cấu hình `@import "tailwindcss"`, `@source`, `@custom-variant` (`dark`, `sketch`) và `@theme inline` để sử dụng các utility chuẩn (`bg-surface`, `text-ink`, `border-edge`, `shadow-card`, `max-w-page`, `max-w-reading`, ...).
- `styles/base.css` & `styles/effects.css`: Font `@font-face`, quy tắc base, hiệu ứng nền vở kẻ/chấm bi, 3D flashcard (`perspective-card`, `preserve-3d`, `backface-hidden`), hiệu ứng nhấn (`.press-effect`) và viền sketch (`[data-ui-style="sketch"]`).
- `lib/ui-variants.ts`: Bảng variant tĩnh (`buttonVariants`, `cardTones`, `badgeTones`, `dialogSizes`, `levelBookVars`, `answerOptionStates`) để Tailwind nhận diện đầy đủ class khi build.
- `components/ui/`: Bộ primitive dùng chung (`Button`, `ButtonLink`, `IconButton`, `Card`, `Dialog`, `Field`, `Badge`, `ProgressBar`, `PageContainer`, `SectionHeading`, `EmptyState`).
- `components/study/`: Component dùng chung cho màn hình học (`StudyShell`, `StudyModeSwitcher`, `StudyScore`, `AnswerOption`).

### Quy ước khi thêm màn hình mới

1. Dùng `PageContainer` (`variant="page" | "reading" | "wide"`), `Card`, `SectionHeading`, `Button` / `ButtonLink` / `IconButton`, `Dialog` và `Field` thay cho class CSS toàn cục mới.
2. Luôn dùng token ngữ nghĩa (`bg-surface`, `text-ink`, `text-ink-muted`, `border-edge`) để tự động hỗ trợ cả light/dark và Neo/Sketch.
3. Khi thêm variant theo dữ liệu (như cấp độ A1–C1–C2 hoặc trạng thái đúng/sai), khai báo chuỗi class đầy đủ trong `lib/ui-variants.ts`, không ghép chuỗi class động.
4. Dùng `npm run typecheck` và `npm run build` từ thư mục gốc (hoặc `npm --prefix webapp run typecheck` / `build`) để xác nhận quét class và static export thành công.

## Hình minh họa

Logo [HelloToeic mèo chào](public/brand/hello-toeic-cat.png) là ảnh PNG nền trong suốt, chỉnh bằng ImageGen từ [logo quyển sách ban đầu](public/brand/hello-toeic.png). Trang chủ dùng bản WebP tối ưu.

<details>
<summary>Prompt chỉnh logo mèo chào</summary>

> Edit the first image, the existing horizontal HelloToeic logo, using the second image only as pose and mood reference. Replace only the open-book symbol at the left with an original cute cream-colored cat mascot bust. Face forward with wide friendly glossy dark eyes, small ears and a tiny nose. The cat raises ONE clearly visible rounded yellow front paw on the viewer's right beside its face, pads facing outward in a cheerful hello wave. Paw must read as a feline paw, integrated with the shoulder, separated cleanly from the face and the lettering. Match the clean bold rounded dark outline and blue/cream/gold style of the existing icon. A small Belish-blue bandana may provide the blue accent. Flat vector-like 2D shapes, very simple readable silhouette at 40 px tall, warm and playful. Keep the original lettering on the right exactly 'HelloToeic', the two original colors, baseline, spacing, proportion and style. Keep the original horizontal lockup, transparent background, full logo with breathing room at the edges. No photography, no black background, no yellow human glove, no book, no extra words including Hello!!, no new background, no watermark.

</details>

<details>
<summary>Prompt thiết kế logo quyển sách ban đầu</summary>

> Create an original horizontal brand logo lockup on a truly transparent background for a friendly Vietnamese English-study web app. The only text must be "HelloToeic", exactly this spelling and capitalization, one unbroken word. At left, design a simple bold, slightly hand-drawn flat icon of a blue open vocabulary notebook that also reads as a speech bubble: the open pages make a distinctive soft V-shaped top, the lower left corner forms a small dialogue tail, and there is a single warm yellow bookmark. Strong dark ink outline, no face. At right, a compact friendly rounded custom handwritten wordmark, dark ink 'Hello', deep cornflower blue 'Toeic', ample legibility, the two parts share one baseline. Palette: deep plum-black #28232B, warm creamy white for pages, bright Belish blue #5194FF for the icon and medium dark blue #2457AD for the second part of the wordmark, yellow ochre bookmark. Clean polished logo graphic in flat colors with assertive silhouettes, no gradients, no drop shadow, no distressed texture, no watermark, no tagline, no background shape. Make the logo fill a wide 3:1 visual footprint with restrained padding and balanced mark-to-type spacing.

</details>

Hình sổ tay được tạo bằng ImageGen với prompt sau.

> Editorial illustration for a modern Vietnamese English learning web app, horizontal 3:2. On a pale warm ivory paper desk: a spiral-bound open vocabulary notebook with subtle ruled lines, a small stack of cream flashcards with abstract lines, and a terracotta red pencil, arranged diagonally from an overhead angle. Rich ink navy cover, muted burnt orange accents, faint soft sage details. Hand-painted gouache and colored pencil on paper, refined editorial illustration, quiet and inviting, light natural shadows, objects fill the image with breathing space, no lettering, no people, no borders, no watermark.
