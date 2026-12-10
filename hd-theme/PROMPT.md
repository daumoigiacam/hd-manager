# Giao việc: Đổi màu toàn app HD Manager + căn header/footer theo từng điện thoại

Đọc hết thư mục `hd-theme/` trước khi sửa. Ảnh mẫu: `mau/truoc/` (hiện tại) và `mau/sau/` (sau khi đổi, 20 màn). Ảnh `sau` chỉ để xem MÀU. Bố cục, cỡ chữ, khoảng cách thật phải giữ đúng như `truoc`.

## 0. Phạm vi
- CHỈ đổi: màu nền, màu chữ, màu nút/nhãn/viền, và vị trí header/footer (mục 3–4).
- KHÔNG đổi: bố cục bên trong màn, thứ tự, nội dung chữ, phông, cỡ chữ, biểu tượng, logic, API, dữ liệu.
- Áp dụng cho MỌI màn của app (kể cả màn không có trong ảnh mẫu) và cả tài khoản khách hàng.
- Mỗi bước 1 commit. Chạy app kiểm tra xong mới sang bước sau.

## 1. Bảng màu (nguồn duy nhất)
- Web: `web/hd-theme.css` (biến `--hd-*`). Flutter: `lib/theme/hd_theme.dart` (`HDColors`). Không ghi mã màu ở chỗ khác.

| Dùng cho | Màu |
|---|---|
| Nền trang (có quầng xanh nhẹ phía trên) | #F5F7F4 |
| Thẻ, khung, hộp thoại, ô số liệu | #FFFFFF, viền #E2E8E2 |
| Ô nhập | nền #FFFFFF hoặc #F6F8F6, viền #D5DDD6, chữ gợi ý #6B786F |
| Chữ chính / chữ phụ | #0E1A12 / #46534B |
| Nút chính, chip/tab đang chọn, nút tạo nhanh | nền #10301E, chữ trắng |
| Nút phụ | nền trắng, viền #E2E8E2, chữ #0E1A12 |
| Tốt, đã thu, số tiền xanh | #1F6B3A trên trắng; nhãn: chữ #10301E trên #E3F2E6 |
| Cảnh báo, chưa chấm, thiếu | chữ #7A4508 trên #FFF1DC |
| Nợ, chi, lỗi, xóa, khấu trừ | chữ #B3261E trên #FCE8E6 |
| Thông tin (đang giao, nghỉ phép) | chữ #1F3F7A trên #E6EEFB |

## 2. Quy đổi bắt buộc
- Mọi header nền xanh đậm/xanh lá/xanh dương → nền xanh nhạt #E3F2E6, giữ nguyên dáng cũ (bo góc dưới 26px nếu header cũ bo góc; header cũ thẳng thì vẫn thẳng). Tiêu đề, chữ, biểu tượng trên header → #0E1A12. Nội dung bên dưới vẫn nền #F5F7F4 để header tách lớp rõ.
- Khi nội dung cuộn dưới header: header hiện bóng mờ nhẹ `0 2px 12px rgba(16,48,30,.08)`; về đầu trang thì bỏ bóng. Chỉ đổi bóng, không đổi chiều cao.
- Nút tròn trên header (quay lại, chuông, lọc, tìm, cài đặt…) → nền trắng, viền #E2E8E2, biểu tượng #0E1A12.
- Ô số liệu/ô chọn/ô tìm nằm trên header cũ (Tài sản, Chấm công, Tổng kết ngày, Giao hàng, Khách đang nợ, Vai trò, Báo cáo, Tin nhắn, Bảng lương) → ô trắng viền mảnh; số giữ màu theo ý nghĩa ở bảng trên.
- Mọi màu xanh dương (#3B5BDB…) ở nút, tab, header (Gói cước, Nhập Xuất Tồn, Báo giá, Vai trò) → theo bảng trên.
- Thẻ nền tối (thẻ tên ở Cài đặt, ô "Thu QR" ở Giao dịch) → nền trắng, chữ đậm.
- Không còn màn nào nền tối. Không dùng chữ xám nhạt hơn #46534B (trừ gợi ý ô nhập), chữ xanh lá sáng, hay chữ trắng trên nền sáng.

## 3. Header & footer tự căn theo từng điện thoại
Không ghi cứng khoảng cách trên/dưới. Lấy vùng an toàn (safe area) của máy:
- Web: thêm `viewport-fit=cover` vào `<meta name="viewport">`, dùng `env(safe-area-inset-top|bottom)` (đã có trong `hd-theme.css`).
- Flutter: `MediaQuery.viewPaddingOf(context)` (đã gói trong `HDInsets` và khung `HDPage`).

Quy tắc:
- **Header**: cách mép trên đúng `vùng an toàn trên + 8px`. Không đè giờ/pin/tai thỏ/Dynamic Island; không thừa khoảng trống. Khi mở trong trình duyệt (vùng an toàn = 0) thì chỉ 8px.
- **Footer**: nằm sát đáy, tràn ngang, cao `60px + vùng an toàn dưới`. Nền #F5F7F4 (97%), viền trên 1px #E2E8E2, không bóng, không bo góc. Mục đang chọn: chữ/biểu tượng #10301E trên nền #E3F2E6; mục khác #46534B. Giữ nguyên số mục và nút "Tạo nhanh" như hiện tại.
- **Nút cố định** (Lưu, Áp dụng giá mới, Kiểm tra & chốt, Lên đơn, Vào ca hộ…): cách mép trên footer 14px; nếu có thanh nút ngang thì nền #F5F7F4 (97%) + viền trên #E2E8E2.
- **Nội dung cuộn** có đệm cuối = footer + nút cố định + 24px, để mục cuối không bị che.
- **Bàn phím mở**: ẩn footer và nút cố định (thêm class `hd-keyboard-open` trên web / dùng `viewInsets.bottom > 0` trên Flutter) để ô nhập không bị che.

## 3b. Thanh trạng thái & thanh điều hướng của điện thoại (bắt buộc)
Nền app sáng nên giờ, pin, sóng, thông báo phải là CHỮ/BIỂU TƯỢNG TỐI, nếu không sẽ bị chìm (lỗi đang gặp trên Android).
- Flutter: bọc app bằng `AnnotatedRegion<SystemUiOverlayStyle>(value: hdSystemUi)` (có sẵn trong hd_theme.dart) và đặt `AppBarTheme.systemOverlayStyle = hdSystemUi`. Không màn nào được dùng `SystemUiOverlayStyle.light`.
- Web/PWA: `<meta name="theme-color" content="#E3F2E6">`; `<meta name="apple-mobile-web-app-status-bar-style" content="default">` (KHÔNG dùng `black-translucent`); trong manifest: `"theme_color": "#E3F2E6", "background_color": "#F5F7F4"`.
- Nút quay lại và mọi biểu tượng trên header phải là #0E1A12 trên nút tròn trắng viền #E2E8E2, không dùng biểu tượng trắng/mờ.
- Kiểm tra trên Android (Samsung) và iPhone: chụp màn hình thấy rõ giờ, pin, sóng ở mọi màn, cả khi cuộn.

## 4. Không nhảy khi cuộn
- Khung 3 phần: header **cố định**, chỉ vùng nội dung cuộn, footer **cố định** (`.hd-app / .hd-header / .hd-content / .hd-footer` trong CSS; `HDPage` trong Flutter).
- Web: dùng `100dvh` (không dùng `100vh` đơn lẻ) để không giật khi thanh địa chỉ Safari/Chrome ẩn hiện; `overscroll-behavior: contain` để không kéo cả trang; footer `position: fixed` + `transform: translateZ(0)`.
- Không đổi chiều cao header khi cuộn, không ẩn/hiện footer khi cuộn.
- Ảnh, biểu đồ, bảng có kích thước cố định trước khi tải xong để nội dung không xô lệch.

## 5. Giữ app nhanh
- Danh sách dài (đơn, khách, giao dịch, sản phẩm, tin nhắn) dùng danh sách chỉ vẽ dòng đang hiện (`ListView.builder` / phân trang như hiện tại).
- Nền chuyển sắc vẽ 1 lần ở gốc app. Không dùng blur. Bóng đổ rất nhẹ hoặc bỏ trong danh sách dài.
- Phông Be Vietnam Pro đóng gói trong app, không tải từ mạng mỗi lần mở.

## 6. Kiểm tra trước khi báo xong
1. Đếm mã màu ghi cứng ngoài `hd-theme.css` / `hd_theme.dart`: phải bằng 0 (trừ logo, màu ngân hàng bên thứ ba).
2. Chụp lại 20 màn trong `mau/truoc/`: so vị trí phải trùng khớp ảnh cũ, màu phải giống `mau/sau/`.
3. Đo tương phản chữ/nền mọi màn: tối thiểu 4.5:1. Liệt kê và sửa chỗ thiếu.
4. Thử trên: iPhone SE, iPhone 15 (Dynamic Island), Android 3 phím ảo, Android vuốt, Safari web và app cài ra màn hình chính (PWA). Mỗi máy gửi ảnh header + footer, và quay 1 đoạn cuộn dài để chứng minh không nhảy.
5. Báo cáo: danh sách file đã sửa, màn nào chưa đổi, vấn đề còn lại.

## 7. Áp dụng cho TẤT CẢ chức năng và giữ chuẩn cho chức năng sau này
- Quét toàn bộ repo, lập danh sách mọi màn/route/module (gồm cả màn quản trị, gói cước, tài khoản khách hàng, hộp thoại, bảng trượt, trang lỗi, trang trống). Đổi hết theo mẫu. Gửi lại danh sách có đánh dấu đã đổi.
- Gom header, footer, nút, ô nhập, thẻ, chip, tab, nhãn trạng thái thành thành phần dùng chung (web: component/class; Flutter: widget). Màn hình chỉ gọi thành phần dùng chung, không tự viết style.
- Chép nội dung `hd-theme/AGENTS_THIET_KE.md` vào `AGENTS.md` ở thư mục gốc repo (tạo mới nếu chưa có) để mọi lần giao việc sau Codex tự tuân theo.
- Tạo mẫu màn trống `templates/man-moi` (web và/hoặc Flutter) đã gắn sẵn khung chuẩn; chức năng mới phải tạo từ mẫu này.
- Tạo script `scripts/check-design`: báo lỗi nếu file màn hình có mã màu ghi cứng hoặc không dùng khung chuẩn. Chạy trong CI/trước khi build.
