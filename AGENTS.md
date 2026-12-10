## Quy tắc thiết kế HD Manager (BẮT BUỘC cho mọi màn hiện có và mọi chức năng thêm sau này)

Mẫu chuẩn: `hd-theme/mau/sau/`. Màu & khung: `hd-theme/web/hd-theme.css` (web) và `lib/theme/hd_theme.dart` (Flutter).

1. Mọi màn mới phải dùng khung chuẩn: web `.hd-app > .hd-header + .hd-content + .hd-footer` (+ `.hd-action` nếu có nút cố định); Flutter `HDPage`. Không tự dựng header/footer riêng.
2. Chỉ dùng màu từ biến `--hd-*` / `HDColors`. Cấm ghi mã màu (#..., rgb, Color(0x...), Colors.xxx) trong file màn hình. Cần màu mới → thêm vào file theme, ghi lý do.
3. Header: nền #E3F2E6, bo góc dưới 26px, chữ và biểu tượng #0E1A12, nút tròn trắng viền #E2E8E2, cách thanh trạng thái 8px (safe area). Ô trong header là ô trắng.
4. Nội dung: nền #F5F7F4, thẻ trắng viền #E2E8E2. Chữ chính #0E1A12, chữ phụ #46534B. Nút chính #10301E chữ trắng. Không nền tối, không xanh dương cho nút.
5. Trạng thái: tốt #1F6B3A / #E3F2E6 · cảnh báo #7A4508 / #FFF1DC · nợ, lỗi, xóa #B3261E / #FCE8E6 · thông tin #1F3F7A / #E6EEFB.
6. Thanh trạng thái điện thoại luôn biểu tượng tối (`hdSystemUi` / meta theme-color #E3F2E6, status-bar-style default).
7. Footer sát thanh vuốt (60px + safe area), nền #F5F7F4, mục đang chọn #10301E trên #E3F2E6. Header/footer cố định, chỉ nội dung cuộn, không nhảy; bàn phím mở thì ẩn footer và nút cố định.
8. Chữ ≥ 13px, tương phản chữ/nền ≥ 4.5:1. Danh sách dài dùng danh sách ảo/phân trang. Không blur.
9. Trước khi xong bất kỳ việc giao diện nào: chạy `scripts/check-design` (không còn mã màu ghi cứng, mọi màn dùng khung chuẩn) và chụp màn 390px gửi kèm.
