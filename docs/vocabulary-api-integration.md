# Tích hợp API từ vựng vào frontend

FE gọi Spring Boot bằng `NEXT_PUBLIC_API_URL` (local: `http://localhost:8080`). Chạy backend trước, mở FE bằng cùng hostname `localhost` để refresh cookie hoạt động. Backend cần cho phép origin FE trong `ALLOWED_ORIGINS`.

## Luồng dữ liệu

- Trang chủ và `/tu-vung/`: `GET /api/vocabulary/collections`. Số chủ đề/từ lấy từ số hàng thực tế, không dùng số nguồn công bố hoặc dữ liệu mock.
- Sách: `/books/{book}/units`. FE giữ đường dẫn sách cũ (`a1`, `ielts-a1`, `c1-c2`) và ánh xạ sang API (`toeic-a1`, `ielts-a1`, `toeic-c1`).
- Chủ đề: `/tu-vung/a1/?unit=people-relationships`. Query `unit` dùng slug thật từ API. Cách này giữ static export và cho phép nhập chủ đề mới mà không cần build lại route động của FE. Các URL chủ đề demo cũ vẫn mở được trang sách và thông báo nếu slug không tồn tại.
- Nội dung học: `/books/{book}/units/{unit}/words?page=N&size=200`, lặp đến hết total. Một bộ dữ liệu phục vụ cả sáu chế độ học. Chủ đề chưa nhập từ có trạng thái trống và không thay bằng từ mẫu.
- Ảnh từ/chủ đề, nghĩa phụ và audio WORD/EXAMPLE lấy từ API. Ưu tiên audio phù hợp giọng đã chọn; thiếu hoặc không phát được audio thì dùng speech synthesis của thiết bị. Tiêu đề/nghĩa/câu ví dụ là nội dung backend, không tự dịch khi đổi ngôn ngữ UI.

## IELTS A1

- Catalog dẫn tới `/tu-vung/ielts-a1/`, đọc đúng `/api/vocabulary/books/ielts-a1` và `/units`.
- Chủ đề dùng `/tu-vung/ielts-a1/?unit={slug}` và lấy từ từ `/books/ielts-a1/units/{slug}/words`; không dùng nội dung mẫu hoặc API TOEIC.
- Nhãn sách ở màn hình học và liên kết quay về ghi rõ IELTS A1. Trạng thái học vẫn nhận dạng theo unit ID và word ID riêng từ API.
- Đã đối chiếu toàn bộ 16 chủ đề: 910 từ, 1.139 nghĩa bổ sung, 3.640 audio; số từ từng chủ đề khớp API catalog, ID chủ đề tách biệt TOEIC A1.
- Đã kiểm tra trên trình duyệt: từ catalog vào sách và chủ đề, ảnh tải được, nhãn IELTS A1 đúng, nghe chép lấy câu ví dụ riêng của IELTS từ API.

## Tiến độ và sổ tay

- Access token giữ trong bộ nhớ qua client auth hiện có. Request riêng tư tự refresh/retry một lần khi 401, không ghi access token vào localStorage.
- Đã đăng nhập: đọc trạng thái unit và ghi cả `known` + `flagged` khi thay một giá trị. Chỉ chuyển thẻ sau khi server lưu thành công. Các thao tác được khóa trong lúc lưu; lỗi hiển thị trên giao diện. Tiến độ sách lấy API `/me/books/{book}/progress`.
- Khách: tiếp tục lưu trạng thái theo ID thật trong localStorage. Không tự upload dữ liệu khách hoặc dữ liệu mock cũ khi đăng nhập. Server là nguồn dữ liệu cho tài khoản.
- `/so-tay-tu-vung/`: khi đăng nhập dùng CRUD notebooks và words của backend; khách giữ sổ tay cục bộ riêng. Có tạo/đổi tên/xóa thư mục, thêm/sửa/xóa từ, tìm kiếm và luyện tập. ID mới từ PUT (copy-on-write) thay ID cũ trong UI.
- Nút quyển sách ở mỗi từ cho phép sao chép từ gốc kèm media vào thư mục tài khoản. Xóa thẻ/sổ tay yêu cầu xác nhận trong UI.
- Dữ liệu đang tải, lỗi mạng, thiếu phiên và nội dung trống đều có trạng thái riêng; không âm thầm quay về mock khi API lỗi.

## Giới hạn

- Điểm quiz, vị trí thẻ và điểm nghe chép vẫn là dữ liệu luyện tập cục bộ; backend chưa có API lưu các điểm này.
- Ngữ pháp, chat, import hàng loạt và chia sẻ notebook công khai chưa có API. Các công cụ nhập/chia sẻ sổ tay khách hiện có vẫn dùng dữ liệu cục bộ.
- API đang trả URL media nguồn. File trong `backend/storage` chưa được backend phục vụ qua HTTP.
- Danh sách cấp độ sách vẫn có các route xuất tĩnh hiện có. Nếu bổ sung cấp độ/collection mới ngoài TOEIC/IELTS A1–C1 cần thêm route FE; thêm unit vào các sách hiện có thì không cần.

## Kiểm tra

Chạy `npm --prefix webapp run typecheck` và `npm --prefix webapp run build`. Kiểm tra trên trình duyệt với backend PostgreSQL thật: số đếm catalog, danh sách chủ đề, các chế độ học, nội dung rỗng, lưu tiến độ sau reload, danh sách ôn và CRUD sổ tay. Tài khoản kiểm tra cần tách khỏi tài khoản người dùng.

Đã kiểm tra tích hợp local với PostgreSQL: catalog TOEIC/IELTS A1 16 chủ đề/910 từ; A2 rỗng; C1 ánh xạ đúng; ảnh từ tải được; known/flagged giữ sau reload; bỏ flagged vẫn giữ known; tạo/thêm/sửa hai lần (ID mới)/xóa notebook và thẻ; từ gốc trong sách không đổi. Tài khoản thử, notebook, sessions và learning states thử đã được dọn. Typecheck và bản build xuất tĩnh 191 trang đã chạy thành công.
