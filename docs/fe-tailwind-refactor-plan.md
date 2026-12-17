# Kế hoạch refactor frontend TomTOEIC sang Tailwind CSS

Ngày lập 05/12/2026  
Trạng thái đã rà soát, cần đối chiếu và nghiệm thu phần refactor hiện có  
Phạm vi `webapp/`

## 1. Mục tiêu

Xây dựng frontend có một hệ design token thống nhất, component UI tái sử dụng và quy ước Tailwind rõ ràng. Khi thay đổi màu, kích thước modal, bo góc, shadow hoặc khoảng cách, các màn hình liên quan nhận thay đổi từ cùng nguồn cấu hình.

Kết quả mong muốn gồm bố cục và trạng thái giao diện được triển khai bằng Tailwind, CSS đặc thù được giới hạn trong các hiệu ứng thực sự cần thiết, và component nghiệp vụ dùng chung các primitive đã chuẩn hóa.

Đây là kế hoạch cho toàn bộ frontend, bao gồm màn hình đang sử dụng, màn hình đang phát triển, trang quản trị, các dialog và các chế độ học.

## 2. Baseline trước refactor

| Khu vực   | Hiện trạng                                                                                 | Việc cần xử lý                                                      |
| --------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Framework | Next.js App Router, React, TypeScript, static export                                       | Giữ tương thích với Server Components và các route sinh tĩnh        |
| Tailwind  | Đã có `tailwindcss` và `@tailwindcss/postcss` v4 trong package, import trong `globals.css` | Thiết lập theme mapping và chuyển cách viết giao diện               |
| CSS       | `globals.css` hơn 1.100 dòng, chứa layout, component, trạng thái và breakpoint             | Chia trách nhiệm và chuyển dần rule sang utilities                  |
| Token     | `notebook-tokens.css` có semantic HSL, nhóm `--nh-*` và theme `cool`                       | Chọn nguồn token chuẩn và lập mapping tương thích                   |
| Alias     | `--ink`, `--white`, `--edge`, `--shelf` cùng tham chiếu các token nền                      | Giảm lớp alias sau khi các nơi sử dụng đã chuyển                    |
| Component | 35 file TSX trong `components/`, nhiều nhóm nút, thẻ và field dùng class toàn cục          | Tách primitive dùng chung và chuẩn hóa variant                      |
| Modal     | Auth, settings, shortcuts và mobile navigation drawer                                      | Gom chuẩn kích thước và hành vi dialog, giữ drawer có quy tắc riêng |
| Theme     | Light, dark, system qua `ThemeProvider`, Neo và sketch qua preferences                     | Utilities phải đi theo class `.dark` và `data-ui-style` hiện tại    |
| Ngôn ngữ  | Tiếng Việt, English, `usePreferences`, `UiText`, `interface-copy.ts`                       | Primitive nhận nội dung từ nơi gọi và hỗ trợ chuỗi dài              |
| Học tập   | Hai luồng `LessonView` và `TopicStudy`, tiến độ lưu cục bộ                                 | Kiểm tra cả hai entry point khi đổi primitive                       |
| Build     | Package gốc điều phối build, `webapp/out/` được stage qua `.openai/stage-webapp.mjs`       | Kiểm tra build cả frontend và luồng đóng gói gốc                    |

Các nhóm cần chú ý gồm selector `:has()`, `data-result`, `aria-pressed`, `aria-current`, pseudo-element, container query, `light-dark()`, CSS 3D và rule override ngoài cascade layer. Những nhóm này có thể thay đổi kết quả hiển thị khi chuyển sang Tailwind.

### Cập nhật sau rà soát ngày 05/12/2026

Workspace hiện đã có các phần của kiến trúc đề xuất. Bảng baseline phía trên ghi lại thời điểm lập kế hoạch. Danh sách giai đoạn phía dưới là checklist nghiệm thu, cần đối chiếu bằng bằng chứng trước khi đánh dấu hoàn tất.

| Hạng mục        | Bằng chứng trong workspace                                                          | Việc còn cần xác nhận                                |
| --------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Entry CSS       | `app/globals.css` hiện có bốn dòng import                                           | Thứ tự layer, CSS output và mọi route                |
| Token và theme  | Đã có `styles/tokens.css`, `theme.css`, `base.css`, `effects.css`                   | Mapping token, độ tương phản và giá trị còn hardcode |
| Source scanning | `theme.css` khai báo `@source` cho app, components, lib                             | Kiểm tra build từ cả thư mục gốc và frontend         |
| Primitive       | Đã có 11 file trong `components/ui/`, 4 file trong `components/study/`              | Hợp đồng props, ref, accessibility và các caller     |
| Component       | Tổng 50 file TSX khi tính cả các thư mục con                                        | Phân biệt đã chuyển style với đã nghiệm thu          |
| Legacy          | `notebook-tokens.css` đã được thay bằng `styles/tokens.css`, chưa thấy `legacy.css` | Alias còn lại và selector đặc thù cần kiểm kê        |
| Quy ước         | README frontend đã có mục kiến trúc Tailwind                                        | Đối chiếu ví dụ với API thực tế                      |
| Phiên bản       | Lockfile ghi Tailwind và PostCSS plugin 4.3.5, package khai báo dải `^4.1.18`       | Dùng lockfile hiện tại làm mốc tái lập build         |

Ưu tiên tiếp theo là nghiệm thu cấu trúc hiện có, khép các điểm thiếu và cập nhật checklist. Các mục đã có implementation được ghi nhận bằng đường dẫn và kết quả kiểm tra.

Các điểm cụ thể cần xử lý trong đợt nghiệm thu

1. `cx()` hiện chỉ nối chuỗi. Caller có thể truyền class cùng nhóm với class nền và tạo kết quả phụ thuộc CSS sinh ra.
2. Màu `paper`, nút `dark` và palette bìa sách còn nằm trong `ui-variants.ts`. Những giá trị dùng chung này cần có token nguồn.
3. `effects.css` còn có các rule nền và trạng thái ở ngoài cascade layer. Cần xác định rule nào thuộc component, utility hoặc base.
4. `Dialog` đã có scroll lock và trả focus. Cần kiểm tra trường hợp dialog mở từ mobile drawer và nhiều overlay để tránh cleanup mở lại cuộn nền quá sớm.
5. Điều kiện hiển thị footer trong `AppShell` hiện phụ thuộc route. Baseline cần phản ánh đúng điều kiện này, tránh vô tình mở rộng phạm vi layout khi refactor.

## 3. Kiến trúc đích

Luồng cấu hình thống nhất đi từ giá trị gốc đến token ngữ nghĩa, mapping Tailwind, primitive UI và cuối cùng là component nghiệp vụ.

```text
styles/tokens.css
  └─ styles/theme.css
       └─ Tailwind utilities
            └─ components/ui/*
                 └─ components nghiệp vụ và app/*/page.tsx
```

### Cấu trúc thư mục dự kiến

```text
webapp/
  app/
    globals.css
  styles/
    tokens.css
    theme.css
    base.css
    effects.css
    legacy.css                 # Chỉ tồn tại trong giai đoạn chuyển đổi
  components/
    ui/
      button.tsx
      button-link.tsx
      icon-button.tsx
      card.tsx
      dialog.tsx
      field.tsx
      badge.tsx
      progress-bar.tsx
      page-container.tsx
      section-heading.tsx
      empty-state.tsx
    study/
      study-shell.tsx
      study-mode-switcher.tsx
      study-score.tsx
      answer-option.tsx
    ...                       # Component nghiệp vụ được chuyển theo từng đợt
  lib/
    ui-variants.ts
  docs/
    fe-tailwind-refactor-plan.md
```

Tạo từng primitive khi có nhóm sử dụng cụ thể trong đợt đang chuyển. Chỉ di chuyển file nghiệp vụ khi đợt đó đem lại ranh giới trách nhiệm rõ ràng và đã cập nhật đầy đủ import.

## 4. Chuẩn hóa design token

### 4.1. Nguồn cấu hình

Chốt ba tầng tên theo implementation hiện có. Giá trị palette HSL nền tảng dùng các tên như `--card`, `--foreground`, `--primary`. Token ngữ nghĩa ứng dụng dùng tiền tố `--app-*` và lưu giá trị CSS hoàn chỉnh. Tầng Tailwind dùng namespace `--color-*`, `--font-*`, `--radius-*`, `--shadow-*`, `--container-*` để tạo utilities. Các token phụ thuộc theme được định nghĩa dưới `:root` và `.dark`.

Nhóm `--nh-*` được xem là alias tương thích hoặc token hiệu ứng trong thời gian kiểm kê. Mỗi alias có nơi sử dụng và điều kiện xóa cụ thể.

Mapping Tailwind dùng `@theme inline` để utilities tham chiếu giá trị đang có hiệu lực trong theme. Chẳng hạn `bg-surface`, `text-ink`, `border-edge`, `shadow-card` và `max-w-modal-compact`.

### 4.2. Nhóm token cần thống nhất

| Nhóm          | Token đề xuất                                                          | Nơi áp dụng                             |
| ------------- | ---------------------------------------------------------------------- | --------------------------------------- |
| Màu nền       | `--app-paper`, `--app-surface`, `--app-surface-muted`, `--app-popover` | Trang, thẻ, panel, menu                 |
| Chữ           | `--app-ink`, `--app-ink-muted`, `--app-link`                           | Văn bản và liên kết                     |
| Hành động     | `--app-action`, `--app-action-ink`                                     | Nút chính và trạng thái chọn            |
| Trạng thái    | `--app-success`, `--app-danger`, foreground và surface tương ứng       | Đáp án đúng/sai, lỗi, thông báo         |
| Viền và focus | `--app-edge`, `--app-line`, `--app-focus`                              | Control, divider, focus-visible         |
| Cấp độ        | Surface và ink cho A1, A2, B1, B2, C1–C2                               | Bìa sách, badge cấp độ                  |
| Font          | `--app-font-ui`, `--app-font-reading`                                  | Itim cho UI, Lora theo vị trí đang dùng |
| Bo góc        | Control, card, modal                                                   | Quy mô nhỏ, vừa, lớn                    |
| Shadow        | Control, card, modal, pressed                                          | Thống nhất độ nổi và nhấn               |
| Layout        | Page max-width, reading width, sidebar width, page inset               | Trang chủ, catalog, bài học, tài khoản  |
| Modal         | Compact width, settings width, viewport gap, max-height                | Các dialog                              |
| Motion        | Duration nhanh, duration lật thẻ, easing, press offset                 | Hover, active, flashcard                |
| Layer         | Navigation, chat, menu theo kiến trúc thực tế                          | Tránh z-index tùy tiện                  |

Giá trị màu HSL hiện tại có dạng ba thành phần, vì vậy mapping phải dùng `hsl(var(--...))`. Các token mới lưu màu hoàn chỉnh có thể dùng trực tiếp `var(--...)`. Mỗi token phải có kiểu giá trị được ghi nhận trong file cấu hình.

### 4.3. Ví dụ mapping đề xuất

Ví dụ rút gọn theo tên token và utility đang có trong workspace. Import Tailwind và directives đặt trong `styles/theme.css`. File token định nghĩa các biến nguồn.

```css
@import 'tailwindcss';

@custom-variant dark (&:where(.dark, .dark *));
@custom-variant sketch (&:where([data-ui-style="sketch"], [data-ui-style="sketch"] *));

@theme inline {
  --color-paper: var(--app-paper);
  --color-surface: var(--app-surface);
  --color-ink: var(--app-ink);
  --color-ink-muted: var(--app-ink-muted);
  --color-edge: var(--app-edge);
  --color-action: var(--app-action);
  --color-action-ink: var(--app-action-ink);

  --font-ui: var(--app-font-ui);
  --shadow-card: var(--app-shadow-card);
  --radius-card: var(--app-radius-card);
  --container-page: var(--app-page-width);
  --container-modal-compact: var(--modal-width-compact);
  --container-modal-settings: var(--modal-width-settings);
}
```

Đặt `@theme` ở cấp cao nhất. Các biến nguồn dùng tên khác biến mapping để tránh tham chiếu vòng. `globals.css` sẽ gom các import theo cascade layer được chốt trong giai đoạn nền tảng.

Cơ chế theme variable và `@theme inline` được đối chiếu với tài liệu Tailwind chính thức. [Theme variables](https://tailwindcss.com/docs/theme)

### 4.4. Quy tắc sử dụng

- Component dùng tên token ngữ nghĩa cho màu, shadow và kích thước dùng chung.
- Spacing dùng thang Tailwind thống nhất, ví dụ 2, 3, 4, 6, 8. Giá trị đặc thù đã được chốt về thiết kế được đưa vào token layout.
- Một giá trị lặp ở nhiều component được xem xét đưa vào token hoặc primitive.
- Arbitrary value dùng cho phép tính viewport, hình học 3D hoặc trường hợp đặc thù, được đặt trong primitive sở hữu nó.
- Màu theo dữ liệu được chọn từ bảng variant hữu hạn. Các chuỗi class được viết đầy đủ.
- `className` của primitive chỉ cho phép mở rộng theo hợp đồng đã xác định. Việc thay màu và kích thước đi qua props variant/size.
- Chỉ thêm helper ghép class khi thực sự cần. Nếu dùng `tailwind-merge`, phải chọn bản tương thích Tailwind v4 và kiểm tra các utility tùy chỉnh.

Ví dụ bảng variant được viết tĩnh để Tailwind nhận diện được class trong bản build. [Detecting classes in source files](https://tailwindcss.com/docs/detecting-classes-in-source-files)

### 4.5. Hợp đồng ghép class

Chốt một cách xử lý cho mỗi primitive trước khi nghiệm thu.

- Variant và size sở hữu màu, padding, chiều cao, viền và typography.
- Caller dùng class bổ sung cho vị trí trong bố cục, ví dụ `justify-self-start` hoặc `w-full`.
- Trường hợp caller thực sự cần override utility cùng nhóm phải được kiểm tra computed style. Chọn thêm prop, loại bỏ utility gốc theo nhánh, hoặc dùng merger tương thích phiên bản đã khóa.
- `cx()` hiện tại chỉ nối chuỗi. Thứ tự class trong thuộc tính HTML không xác định utility nào thắng.
- Màu dữ liệu động hữu hạn đi qua bảng variant. Giá trị runtime liên tục như tọa độ account menu có thể dùng inline style hoặc CSS variable ở đúng component sở hữu.
- Với variant mới, kiểm tra ít nhất một caller thực tế và bản CSS production được sinh ra.

## 5. Chuẩn component dùng chung

| Component      | Hợp đồng dự kiến                                        | Trách nhiệm                                    |
| -------------- | ------------------------------------------------------- | ---------------------------------------------- |
| Button         | Variant primary, secondary, ghost, danger. Size sm, md  | Padding, viền, trạng thái chờ, disabled, focus |
| ButtonLink     | Variant và size cùng Button                             | Liên kết có hình thức nút, giữ semantic anchor |
| IconButton     | Accessible label bắt buộc, size thống nhất              | Nút icon, phát âm, đóng, mở rộng               |
| Card           | Tone surface, muted. Padding theo variant               | Nền, bo góc, viền, shadow                      |
| Dialog         | Size compact, settings. Title, description tùy nội dung | Kích thước, cuộn, focus, Escape, backdrop      |
| Field          | Label, hint, error, inputId                             | Gắn nhãn, lỗi, placeholder, focus              |
| Badge          | Tone và size                                            | Loại từ, cấp độ, trạng thái                    |
| ProgressBar    | Value, max, accessible label                            | Tiến độ sách và chủ đề                         |
| PageContainer  | Variant page, reading                                   | Chiều rộng, inset, căn nội dung                |
| SectionHeading | Heading level, optional action                          | Tiêu đề section và đường kẻ                    |
| EmptyState     | Title, description, optional action                     | Loading/empty/error theo nơi sử dụng           |
| AnswerOption   | Index, selected, result, disabled                       | Đáp án trắc nghiệm và điền câu                 |
| StudyScore     | Current, total, correct, answered                       | Bộ đếm chế độ học                              |

Native `dialog` tiếp tục là nền tảng cho hộp thoại. Cần kiểm tra focus trap của trình duyệt, đóng bằng Escape, nhấn nền, trả focus về nút mở, scroll lock và khả năng có nhiều overlay.

Mobile drawer có kích thước và vị trí riêng. Chat có hai trạng thái thu gọn/mở rộng riêng. Hai nhóm này dùng token layout phù hợp với vai trò của chúng.

Hợp đồng primitive phải quy định `type="button"` mặc định cho Button, cách `busy` tương tác với `disabled`, và cách caller chủ động dùng `type="submit"`. Field phải nối label, hint và error với input qua ID, `aria-describedby`, `aria-invalid` theo caller. Dialog phải có accessible name từ heading hoặc `aria-label`.

### Chuẩn kích thước cần giữ làm baseline

| Loại giao diện                 | Kích thước chuẩn ban đầu                            |
| ------------------------------ | --------------------------------------------------- |
| Đăng nhập, đăng ký             | Tối đa 26rem, tương đương 416px khi root font 16px  |
| Phím tắt                       | Tối đa 26rem                                        |
| Cài đặt                        | Tối đa 28rem, tương đương 448px khi root font 16px  |
| Dialog height                  | Tối đa 40rem và được giới hạn bởi viewport          |
| Khoảng hở dialog trên viewport | Tổng 1.5rem theo mỗi chiều tính toán                |
| Page container                 | Max-width 76rem theo baseline hiện tại              |
| Topic grid                     | 1, 2, 3 hoặc 4 cột theo container                   |
| Ảnh thẻ chủ đề                 | Tỉ lệ 2/1, chiều cao tối đa 11rem                   |
| Flashcard                      | Hai mặt, xoay trục X, reduced-motion tắt transition |

Thay đổi các giá trị này trong giai đoạn refactor cần được so với ảnh baseline trước khi áp dụng đồng loạt.

## 6. Phân chia CSS và Tailwind

| File          | Trách nhiệm sau refactor                                                      |
| ------------- | ----------------------------------------------------------------------------- |
| `tokens.css`  | Giá trị token, light/dark, giá trị Neo/sketch                                 |
| `theme.css`   | Mapping `@theme inline`, custom variant, utility đặc thù dùng lại             |
| `base.css`    | Font-face, body, color-scheme, quy tắc nền tảng cần thiết                     |
| `effects.css` | Nền giấy/vở, nét vẽ, pseudo-element, hiệu ứng cần CSS chuyên biệt             |
| `globals.css` | Entry point và thứ tự import/layer                                            |
| JSX           | Tailwind cho layout, spacing, typography, border, radius, responsive và state |

Hiệu ứng flashcard ưu tiên utilities 3D của phiên bản Tailwind đã khóa. Phần hình học còn lại có thể nằm trong `effects.css` nếu giúp code rõ hơn.

Các rule global ngoài layer có thể ghi đè utilities trong layer. Khi chuyển một nhóm component, cần chuyển hoặc loại bỏ các rule liên quan trong cùng đợt để quyền sở hữu style rõ ràng. Nếu cần giữ legacy trong thời gian chuyển tiếp, khai báo layer rõ ràng, ví dụ `theme, base, legacy, components, utilities`, và bọc toàn bộ rule legacy vào layer tương ứng. Việc đưa rule vào layer phải được so baseline trước khi chuyển component. Chỉ tạo `legacy.css` khi còn rule thực sự cần chuyển tiếp.

Phân loại tương tự với `effects.css`. Rule như nền giấy có lớp riêng và hiệu ứng 3D thuộc `components`, utility dùng lại đi qua `@utility` hoặc layer utilities phù hợp, scroll lock thuộc base/hành vi overlay. CSS ngoài layer cần có lý do và kiểm tra thứ tự ưu tiên cụ thể.

Những selector như `.topic-study .button`, `.auth-modal :is(button, input)` và nhóm `:is(.button, .topic-row, ...)` cần được đưa vào danh sách phụ thuộc trước khi thay một class nền.

## 7. Lộ trình triển khai

### Giai đoạn 0 — Kiểm kê và ghi nhận baseline

Ở trạng thái hiện tại, chụp snapshot của bản đang chạy và đối chiếu tài liệu/ảnh trước refactor khi có. Ghi riêng các khác biệt đã tồn tại trước đợt rà soát để việc nghiệm thu không nhận nhầm lỗi cũ.

- [ ] Lập danh sách mọi route, component, dialog và class đang dùng.
- [ ] Ghi nhận phụ thuộc selector và alias token.
- [ ] Ghi phiên bản từ lockfile và dùng `npm ci` khi cần tái lập môi trường. Các thay đổi phiên bản thư viện có phạm vi và tiêu chí kiểm tra riêng.
- [ ] Chạy typecheck và build hiện tại, ghi nhận lỗi có sẵn nếu có.
- [ ] Chụp baseline light/dark, Neo/sketch, Việt/Anh cho các màn hình chính.
- [ ] Ghi nhận hành vi phím tắt, lật thẻ, chấm điểm, progress, auth và chat.

**Đầu ra** là checklist màn hình, bảng token cũ → mới và danh sách rủi ro cascade. Các ảnh baseline là tài liệu kiểm tra phục vụ refactor.

### Giai đoạn 1 — Thiết lập token và Tailwind theme

- [ ] Tạo `styles/tokens.css`, `theme.css`, `base.css` và điểm import thống nhất.
- [ ] Bổ sung semantic token cho màu hardcode, modal, answer state, badge cấp độ và motion.
- [ ] Mapping các token sang utilities Tailwind v4.
- [ ] Cấu hình custom variant cho class `.dark` hiện có và sketch.
- [ ] Xác định source scanning ổn định khi build từ gốc và từ `webapp/`.
- [ ] Giữ alias tương thích cho các component đang chuyển, ghi rõ đợt xóa.
- [ ] Chốt layer của legacy để không vô tình ghi đè utilities.

**Điều kiện hoàn tất** là theme nguồn điều khiển được các utilities thử nghiệm, và build từ cả hai thư mục nhận được class cần thiết.

Class `.dark` phải là nguồn trạng thái cho utilities dark theo cơ chế hiện có. [Dark mode](https://tailwindcss.com/docs/dark-mode)

### Giai đoạn 2 — Xây primitive UI

- [ ] Triển khai Button, ButtonLink, IconButton trước.
- [ ] Triển khai Card, Field, Badge và ProgressBar theo các nơi đang dùng.
- [ ] Triển khai Dialog và chuyển auth, settings, shortcuts lần lượt.
- [ ] Triển khai PageContainer, SectionHeading, EmptyState.
- [ ] Chuyển một màn hình nhỏ làm mẫu để kiểm tra API primitive.
- [ ] Kiểm tra variant, disabled, busy, focus-visible và long text.

**Điều kiện hoàn tất** là mỗi primitive có caller thực tế, API dễ đọc và đáp ứng các tone/theme đã chốt. Native props, refs và event handler được forward đầy đủ theo nhu cầu sử dụng. Tone `paper` của auth/settings hiện cố định nền sáng, cần ghi nhận rõ trong baseline và có token tương ứng.

### Giai đoạn 3 — Chuyển shell và điều hướng

- [ ] AppShell, sidebar, mobile drawer và topbar.
- [ ] BrandLink, AccountMenu và SiteFooter.
- [ ] Loading/storage notice và development placeholders.
- [ ] Hero và phần ủng hộ.
- [ ] Thống nhất content width, page inset, sticky/fixed và scroll.
- [ ] Kiểm tra overlay menu, dialog và chat khi dùng cùng nhau.

**Điều kiện hoàn tất** là các route dùng chung quy ước container và điều kiện footer tương ứng baseline, với menu desktop/mobile có hành vi đã được kiểm tra.

### Giai đoạn 4 — Chuyển thư viện sách và danh mục chủ đề

- [ ] StudyCatalog, VocabularyShelf, GrammarShelf.
- [ ] StudyBookGrid và BookTopicGrid.
- [ ] BookTopicProgress và TopicList.
- [ ] Giữ container query để số cột phù hợp vùng nội dung cạnh sidebar.
- [ ] Dùng variant cấp độ cho A1 đến C1–C2.
- [ ] Đối chiếu kích thước card, ảnh, tên dài, progress và hover.

**Điều kiện hoàn tất** là card và catalog dùng token thống nhất, chuyển route đúng và có responsive tương đương baseline.

### Giai đoạn 5 — Chuyển các màn hình học

- [ ] Tách phần hiển thị trong TopicStudy theo từng chế độ khi có thể chuyển độc lập.
- [ ] Dùng chung StudyShell, StudyModeSwitcher, StudyScore và AnswerOption.
- [ ] Chuyển TopicFlashcard, flashcard ví dụ và hiệu ứng lật.
- [ ] Chuyển quiz, typing, fill, dictation, matching và bảng phím tắt.
- [ ] Chuyển LessonView cũ, GrammarExercise và PresentSimpleLesson.
- [ ] Chuyển VocabularyPractice, VocabularyNotebook, ListeningPractice.
- [ ] Giữ state và thuật toán học trong component/hook đang sở hữu chúng cho đến khi tách có lý do rõ ràng.
- [ ] Kiểm tra localStorage cũ, biết/chưa biết, cờ ôn tập và quay về progress sách.

**Điều kiện hoàn tất** là cả luồng `/bai-hoc/[slug]/` và `/tu-vung/[level]/[topic]/` hoạt động với primitive mới. Phím tắt, phát âm, chấm điểm và tiến độ phải khớp hành vi đã ghi nhận.

### Giai đoạn 6 — Chuyển tài khoản, quản trị, chat và trang phụ

- [ ] Account, AuthForm và giao diện Google sign-in.
- [ ] AdminDashboard, bảng dữ liệu và metric card.
- [ ] SupportChat, composer, attachment và các trạng thái kết nối.
- [ ] Tài liệu Markdown, tài nguyên, trang 404 và các route ít sử dụng.
- [ ] Kiểm tra các component bị che bởi trang “Đang phát triển” để hoàn tất phạm vi FE.
- [ ] Kiểm tra role admin, signed-in/guest, loading, empty và error theo dữ liệu hợp lệ.

**Điều kiện hoàn tất** là toàn bộ component đã được kiểm kê đều có trạng thái chuyển đổi rõ ràng và không còn phụ thuộc style legacy.

### Giai đoạn 7 — Dọn CSS và chốt quy ước

- [ ] Xóa từng rule legacy sau khi đã kiểm tra hết caller.
- [ ] Xóa alias token cũ sau khi tìm kiếm xác nhận không còn sử dụng.
- [ ] Đánh giá theme `cool` theo caller và dữ liệu lưu trước khi bỏ alias.
- [ ] Gỡ class chết, selector override thừa và file tạm của migration.
- [ ] Cập nhật `webapp/README.md` với token, primitive, variant và cách thêm màn hình mới.
- [ ] Chạy kiểm tra cuối và so sánh CSS sinh ra từ build.
- [ ] Xác nhận pipeline stage vẫn nhận đúng tài sản và route.

**Điều kiện hoàn tất** là `globals.css` chỉ còn entry point và base cần thiết, component dùng Tailwind/token đã thống nhất, và không còn `legacy.css`.

## 8. Quy ước cho lần phát triển tiếp theo

1. Chọn primitive đã có cho nút, dialog, field, thẻ, progress và trạng thái đáp án.
2. Chọn token theo vai trò của màu hoặc kích thước.
3. Thêm variant hữu hạn khi phát sinh khác biệt có thể tái sử dụng.
4. Đặt layout feature gần component sở hữu nó bằng Tailwind.
5. Dùng state attribute và ARIA theo hành vi, ví dụ `aria-pressed`, `data-result`, `disabled`.
6. Dùng chuỗi class đầy đủ trong bảng variant để build phát hiện được.
7. Kiểm tra light/dark, Việt/Anh, mobile và keyboard trước khi hoàn tất.
8. Khi đổi token dùng chung, kiểm tra các nhóm màn hình có sử dụng token đó.

Ví dụ cách dùng sau refactor

```tsx
<Button variant="primary" size="md" disabled={!answer.trim()}>
  {ui('checkAnswer')}
</Button>

<Dialog
  open={open}
  onClose={() => setOpen(false)}
  size="compact"
  ariaLabelledBy="shortcut-title"
>
  <h2 id="shortcut-title">{shortcutTitle}</h2>
  <ShortcutTable />
</Dialog>

<Card className="grid gap-4">
  <SectionHeading level={2}>{title}</SectionHeading>
  {children}
</Card>
```

Ví dụ Dialog khớp API hiện có. `shortcutTitle` nhận chuỗi dịch từ component nghiệp vụ. Các biến trong ví dụ được khai báo tại caller.

## 9. Kiểm tra và nghiệm thu

### Ma trận giao diện

- Viewport đại diện 390px, 768px, 1280px và 1920px.
- Light/dark và system đổi theo hệ điều hành.
- Neo/sketch.
- Tiếng Việt/English, bao gồm tiêu đề dài và nút nhiều chữ.
- Guest, người dùng, admin và các trạng thái tải/lỗi có thể tái hiện.
- Reduced-motion và điều hướng bằng bàn phím.

Các route đại diện cần kiểm tra gồm trang chủ, hai danh mục sách, sách TOEIC/IELTS từng cấp độ, bài học mẫu, ngữ pháp A1, tài khoản, admin, cài đặt và 404.

### Kiểm tra hành vi

- Dialog mở/đóng, Escape, backdrop, focus trap, focus restoration và nội dung cuộn.
- Sidebar/mobile drawer, account menu và link điều hướng.
- Flashcard lật hai mặt và reset đúng khi chuyển từ.
- Quiz/fill chọn bằng phím số, ngăn chấm lặp và tính điểm.
- Typing kiểm tra bằng Enter, xem đáp án và chuyển câu.
- Dictation/matching theo chức năng hiện có.
- Phát âm theo voice preference.
- Tiến độ/flags và dữ liệu preferences đã lưu từ phiên bản cũ.
- Chat, attachment và form tài khoản theo khả năng kết nối hiện tại.

Thêm test có trọng tâm cho primitive tương tác hoặc lỗi regression cụ thể nếu bộ kiểm tra hiện có chưa bao phủ. Với đợt chỉ đổi style, so sánh hình và kiểm tra tương tác trực tiếp là bước nghiệm thu chính.

### Lệnh kiểm tra

Chạy từ thư mục gốc

```powershell
npm run typecheck
npm run build
```

Khi cần kiểm tra riêng frontend

```powershell
npm --prefix webapp run typecheck
npm --prefix webapp run build
```

Chỉ xác nhận một đợt đã xong khi typecheck, build và checklist tương ứng đều đạt.

### Tiêu chí hoàn tất toàn bộ

- Các component có trong kiểm kê đã chuyển sang cấu trúc Tailwind/token đích.
- Giá trị dùng chung đi qua token hoặc primitive đã định nghĩa.
- CSS riêng có lý do cụ thể và vị trí sở hữu rõ ràng.
- Các dialog tuân theo chuẩn kích thước, focus và scrolling.
- Các card, form và mode học dùng cùng variant và state styling.
- Source scanning nhận đủ class khi build ở cả thư mục gốc và `webapp/`.
- Toàn bộ route tĩnh và tài sản cần thiết xuất được.
- Hành vi, nội dung, lựa chọn ngôn ngữ và dữ liệu học đã lưu được kiểm tra.
- Quy ước cho component mới có ví dụ thực tế trong README.

## 10. Cách chia đợt và khôi phục

Mỗi đợt chuyển một nhóm component cùng selector phụ thuộc của nó, đi kèm ảnh baseline, ảnh sau chuyển và kết quả kiểm tra. Hoàn tất đợt trước khi chuyển nhóm có phạm vi rộng hơn.

Thứ tự phụ thuộc chính

```text
Kiểm kê
  → Token và Tailwind theme
  → Primitive UI
  → Shell và điều hướng
  → Catalog và thẻ
  → Màn hình học
  → Tài khoản, quản trị, chat, trang phụ
  → Xóa legacy và nghiệm thu
```

Mỗi đợt có phạm vi diff riêng để review và khôi phục. Khi triển khai có commit, gom thay đổi theo từng đợt. Nếu phát hiện hồi quy, khôi phục phần thay đổi của đợt liên quan trên nhánh làm việc, có đối chiếu các thay đổi khác của người dùng.

Việc xóa alias/token và rule cũ là phần cuối của mỗi nhóm caller. Chưa xác nhận hết caller thì tiếp tục giữ lớp tương thích của nhóm đó.

## 11. Rủi ro cần kiểm soát

| Rủi ro                                                                 | Cách xử lý                                                        |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Legacy CSS thắng utilities do layer hoặc specificity                   | Kiểm kê selector, chuyển theo nhóm, kiểm tra computed styles      |
| Dark utilities chạy theo media query khác với nút cài đặt              | Custom variant theo class `.dark` hiện có                         |
| Build thiếu class do ghép chuỗi động                                   | Bảng class tĩnh, xác nhận source scanning từ hai entry point      |
| Đổi token làm ảnh hưởng cả modal hoặc thẻ ngoài dự kiến                | Mapping caller và so baseline trước khi đổi giá trị               |
| Đổi layout từ container query sang breakpoint viewport làm thẻ quá lớn | Giữ điều kiện theo độ rộng container thực tế                      |
| Tách component vô tình đổi state hoặc storage key                      | Di chuyển UI theo đợt, kiểm tra dữ liệu cũ và route gốc           |
| Chuyển tất cả component thành client làm tăng bundle                   | Chỉ đặt client boundary tại phần tương tác                        |
| Refactor mất focus, native dialog hoặc semantics của link              | Primitive có hợp đồng ARIA, refs và focus được kiểm tra           |
| Thay đổi Google-rendered button bị SDK ghi đè                          | Bao lớp trình bày theo tích hợp hiện có, kiểm tra sau khi SDK tải |
| CSS 3D bị flatten hoặc mặt sau bị đọc trùng                            | Giữ transform-style, backface visibility, ARIA và reduced-motion  |

## 12. Điểm bắt đầu sau rà soát

Workspace đã có token, primitive và nhiều component chuyển sang Tailwind. Đợt tiếp theo ưu tiên theo thứ tự sau.

1. Ghi nhận snapshot hiện tại, đánh dấu từng mục đã triển khai và từng mục đã nghiệm thu.
2. Chốt hợp đồng class của primitive và chuyển các màu dùng chung còn hardcode vào token.
3. Phân loại rule trong `effects.css` và kiểm tra lại thứ tự cascade.
4. Nghiệm thu Dialog, Button và Field trước khi rà từng màn hình theo giai đoạn 3–6.
5. Chạy kiểm tra cuối, ghi lại route, theme, viewport và kết quả thực tế.

### Bảng nghiệm thu cho từng đợt

| Nhóm                 | Đã có implementation            | Typecheck/build                              | Kiểm tra giao diện/hành vi | Vấn đề còn lại                      |
| -------------------- | ------------------------------- | -------------------------------------------- | -------------------------- | ----------------------------------- |
| Token và theme       | Có, cần đối chiếu token mapping | Chưa xác nhận trong lần rà soát tài liệu này | Chưa xác nhận              | Class conflict, layer, màu hardcode |
| Primitive UI         | Có                              | Chưa xác nhận                                | Chưa xác nhận              | Contract props, refs và overlay     |
| Shell và catalog     | Đã có nhiều component chuyển    | Chưa xác nhận                                | Chưa xác nhận              | Footer theo route, responsive       |
| Màn hình học         | Đã có component chuyển          | Chưa xác nhận                                | Chưa xác nhận              | Phím tắt, điểm, tiến độ, lật thẻ    |
| Account, admin, chat | Đã có component chuyển          | Chưa xác nhận                                | Chưa xác nhận              | Kết nối, trạng thái lỗi, SDK        |

Tách việc có implementation với việc đã vượt qua kiểm tra. Mỗi ô nghiệm thu được cập nhật kèm lệnh hoặc thao tác và kết quả. Các kiểm tra cần backend, Google hoặc kênh chat có blocker kết nối phải được ghi lại theo môi trường kiểm tra.

### Trình tự tham chiếu khi triển khai từ đầu

Đợt đầu gồm kiểm kê, token mapping Tailwind v4, Button/IconButton và Dialog. Dùng modal phím tắt làm màn hình mẫu để xác nhận chuẩn màu, kích thước, focus và responsive.

Sau khi đợt mẫu đạt kiểm tra, mở rộng sang auth/settings, shell và các danh mục. Cách chia này giúp nhìn thấy hiệu quả của bộ component chung trước khi chuyển các màn hình học có nhiều state.
