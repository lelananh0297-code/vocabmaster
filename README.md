# VocabMaster Builder Online — Hướng dẫn triển khai & Phân quyền GV/HS

## 1. Phân quyền Giáo viên & Học sinh
- **Khi học sinh mở link chia sẻ** (`?set=...` hoặc `#data=...` hoặc `?mode=student`):
  - Giao diện **tự động khóa hoàn toàn** các tab **Giáo viên quản lý**, **Bảng điểm** và nút đăng nhập GV. Học sinh chỉ thấy đúng bài ôn tập được giao.
- **Khi giáo viên mở trang gốc**:
  - Mặc định ẩn các mục quản lý để tránh lộ khi chiếu màn hình.
  - Giáo viên bấm **GV đăng nhập** (mật khẩu mặc định: `1234`, có thể đổi trong mục *Giáo viên quản lý*) để mở tab tạo bộ từ và xem bảng điểm.

## 2. Đưa lên mạng miễn phí (GitHub Pages / Netlify)
1. Tải 3 file `index.html`, `style.css`, `app.js` lên repository GitHub hoặc Netlify Drop.
2. Mở trang gốc của bạn, bấm **GV đăng nhập** (`1234`), nhập từ vựng và bấm **Lưu bộ từ & Tạo link học sinh** để gửi cho học sinh.

## 3. Lưu điểm trực tuyến với Supabase
1. Tạo dự án miễn phí tại [supabase.com](https://supabase.com).
2. Vào **SQL Editor**, chạy nội dung file `SUPABASE_SETUP.sql`.
3. Lấy **Project URL** và **anon public key** dán vào tab **Giáo viên quản lý**.
