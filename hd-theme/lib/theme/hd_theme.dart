// HD Manager – CHỈ ĐỔI MÀU NỀN & MÀU CHỮ cho toàn app (ban ngày, tương phản cao).
// File này KHÔNG đổi phông, cỡ chữ, bo góc, khoảng cách, vị trí. Chỉ có màu.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Thanh trạng thái & thanh điều hướng của máy: biểu tượng TỐI trên nền sáng.
const hdSystemUi = SystemUiOverlayStyle(
  statusBarColor: Colors.transparent,
  statusBarIconBrightness: Brightness.dark, // Android: giờ, pin màu tối
  statusBarBrightness: Brightness.light, // iOS: chữ thanh trạng thái màu tối
  systemNavigationBarColor: Color(0xFFF5F7F4),
  systemNavigationBarIconBrightness: Brightness.dark,
  systemNavigationBarDividerColor: Color(0xFFE2E8E2),
);

class HDColors {
  HDColors._();
  // Nền
  static const page = Color(0xFFF5F7F4); // nền trang
  static const surface = Colors.white; // thẻ, khung, bảng trượt
  static const field = Color(0xFFF6F8F6); // nền ô nhập
  static const line = Color(0xFFE2E8E2); // viền, vạch ngăn
  // Chữ
  static const ink = Color(0xFF0E1A12); // chữ chính – 17.9:1 trên trắng
  static const muted = Color(0xFF46534B); // chữ phụ – 7.5:1 trên nền trang
  static const hint = Color(0xFF6B786F); // gợi ý trong ô nhập (không dùng cho chữ nội dung)
  // Thương hiệu
  static const primary = Color(0xFF10301E); // nút chính (chữ trắng), mục đang chọn ở footer
  static const green = Color(0xFF2E9E50); // công tắc bật, trạng thái tốt
  static const tint = Color(0xFFE3F2E6); // nền nhãn/biểu tượng xanh nhạt
  static const greenText = Color(0xFF1F6B3A); // số tiền/chữ xanh trên nền trắng
  // Trạng thái (chữ / nền)
  static const amber = Color(0xFF7A4508), amberBg = Color(0xFFFFF1DC);
  static const red = Color(0xFFB3261E), redBg = Color(0xFFFCE8E6);
  static const blue = Color(0xFF1F3F7A), blueBg = Color(0xFFE6EEFB);
}

/// Nền trang: xám xanh rất nhạt + quầng xanh nhẹ phía trên. Không phải nền tối.
const hdPageDecoration = BoxDecoration(
  color: HDColors.page,
  gradient: RadialGradient(
    center: Alignment(0, -1.24), radius: 1.2,
    colors: [Color(0x332E9E50), Color(0x002E9E50)], stops: [0, 0.62],
  ),
);

class HDBackground extends StatelessWidget {
  const HDBackground({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => DecoratedBox(decoration: hdPageDecoration, child: child);
}

/// Áp màu lên theme HIỆN CÓ của app, giữ nguyên mọi thứ khác:
/// MaterialApp(theme: hdColorsOnly(themeCu), builder: (c, child) => HDBackground(child: child!))
ThemeData hdColorsOnly(ThemeData old) {
  return old.copyWith(
    brightness: Brightness.light,
    scaffoldBackgroundColor: Colors.transparent,
    canvasColor: HDColors.surface,
    cardColor: HDColors.surface,
    dividerColor: HDColors.line,
    colorScheme: old.colorScheme.copyWith(
      brightness: Brightness.light,
      primary: HDColors.primary, onPrimary: Colors.white,
      secondary: HDColors.green, onSecondary: Colors.white,
      surface: HDColors.surface, onSurface: HDColors.ink,
      onSurfaceVariant: HDColors.muted, outline: HDColors.line,
      error: HDColors.red, onError: Colors.white,
    ),
    // Chỉ đổi MÀU chữ, giữ nguyên phông/cỡ/độ đậm đang có
    textTheme: old.textTheme.apply(bodyColor: HDColors.ink, displayColor: HDColors.ink),
    iconTheme: old.iconTheme.copyWith(color: HDColors.ink),
    appBarTheme: old.appBarTheme.copyWith(
      backgroundColor: Colors.transparent, // đầu trang xanh đặc -> nền sáng
      foregroundColor: HDColors.ink,
      surfaceTintColor: Colors.transparent,
      systemOverlayStyle: hdSystemUi,
      iconTheme: const IconThemeData(color: HDColors.ink),
    ),
    inputDecorationTheme: old.inputDecorationTheme.copyWith(
      fillColor: HDColors.field,
      hintStyle: (old.inputDecorationTheme.hintStyle ?? const TextStyle()).copyWith(color: HDColors.hint),
      labelStyle: (old.inputDecorationTheme.labelStyle ?? const TextStyle()).copyWith(color: HDColors.muted),
    ),
    navigationBarTheme: old.navigationBarTheme.copyWith(
      backgroundColor: HDColors.page, elevation: 0, surfaceTintColor: Colors.transparent,
      indicatorColor: HDColors.tint,
      iconTheme: WidgetStateProperty.resolveWith((s) => IconThemeData(
          color: s.contains(WidgetState.selected) ? HDColors.primary : HDColors.muted)),
    ),
    bottomNavigationBarTheme: old.bottomNavigationBarTheme.copyWith(
      backgroundColor: HDColors.page, // footer cùng màu nền app, sát đáy
      elevation: 0,
      selectedItemColor: HDColors.primary,
      unselectedItemColor: HDColors.muted,
    ),
  );
}

/// Khoảng cách tự động theo từng điện thoại (tai thỏ, Dynamic Island, thanh vuốt, phím ảo Android).
/// - Header: cách thanh trạng thái (giờ, pin, sóng) đúng 8px.
/// - Footer: nằm sát trên thanh điều hướng của điện thoại.
/// - Nút cố định (Lưu, Đổi gói…): cách mép trên footer 14px.
class HDInsets {
  HDInsets._();
  static const headerGap = 8.0; // dưới thanh trạng thái
  static const footerBar = 60.0; // chiều cao phần bấm của footer
  static const actionGap = 14.0;
  static double top(BuildContext c) => MediaQuery.viewPaddingOf(c).top + headerGap;
  static double bottom(BuildContext c) => MediaQuery.viewPaddingOf(c).bottom; // 0 nếu máy có phím cứng
  static double footerHeight(BuildContext c) => footerBar + bottom(c);
  static double actionBottom(BuildContext c) => footerHeight(c) + actionGap;
}

/// Khung chuẩn cho mọi màn trong app: header + nội dung cuộn + (nút cố định) + footer.
class HDPage extends StatelessWidget {
  const HDPage({super.key, required this.header, required this.body, this.footer, this.action});
  final Widget header; // hàng: nút quay lại + tiêu đề + nút phụ (giữ nguyên như hiện tại)
  final Widget body;
  final Widget? footer; // thanh menu dưới
  final Widget? action; // nút cố định phía trên footer
  @override
  Widget build(BuildContext context) {
    // Bàn phím đang mở -> ẩn footer & nút cố định để không che ô nhập
    final keyboard = MediaQuery.viewInsetsOf(context).bottom > 0;
    final footer = keyboard ? null : this.footer;
    final action = keyboard ? null : this.action;
    final fh = footer == null ? HDInsets.bottom(context) : HDInsets.footerHeight(context);
    final bottomPad = fh + (action == null ? 24 : 56 + HDInsets.actionGap + 24);
    return Scaffold(
      backgroundColor: Colors.transparent,
      resizeToAvoidBottomInset: true,
      body: Stack(children: [
        Column(children: [
          Container(
            decoration: const BoxDecoration(
              color: HDColors.tint, // header xanh nhạt, chữ #0E1A12
              borderRadius: BorderRadius.vertical(bottom: Radius.circular(26)),
            ),
            padding: EdgeInsets.fromLTRB(16, HDInsets.top(context), 16, 12),
            child: header,
          ),
          const SizedBox(height: 12),
          Expanded(
            child: MediaQuery.removePadding(
              context: context, removeTop: true, removeBottom: true,
              // Màn danh sách dài: truyền body là ListView.builder và tự đặt padding đáy = bottomPad
              child: SingleChildScrollView(padding: EdgeInsets.fromLTRB(16, 8, 16, bottomPad), child: body),
            ),
          ),
        ]),
        if (action != null)
          Positioned(left: 16, right: 16, bottom: HDInsets.actionBottom(context), child: action!),
        if (footer != null)
          Positioned(
            left: 0, right: 0, bottom: 0,
            child: Container(
              decoration: const BoxDecoration(
                color: Color(0xF7F5F7F4),
                border: Border(top: BorderSide(color: HDColors.line)),
              ),
              padding: EdgeInsets.only(bottom: HDInsets.bottom(context)),
              child: SizedBox(height: HDInsets.footerBar, child: footer),
            ),
          ),
      ]),
    );
  }
}
