# Hướng dẫn chạy (bước 1: đăng nhập)

## Cần cài
- .NET 10 SDK
- Visual Studio 2026 (hoặc VS Code)
- SQL Server Express và SSMS

## 1. Cơ sở dữ liệu
Trong SSMS, mở và chạy (F5) lần lượt trong thư mục database: 01, 02, 03, 04.
Nếu đã chạy 01-03 trước đó thì chỉ cần chạy 04.

## 2. Cấu hình
- Sửa ConnectionStrings trong Cmms.API/appsettings.json nếu tên server khác `.\SQLEXPRESS`.
- Mở terminal tại thư mục Cmms, đặt khóa JWT (thay bằng chuỗi ngẫu nhiên của bạn, từ 32 ký tự):

      dotnet user-secrets set "Jwt:Key" "chuoi-ngau-nhien-cua-ban-dai-hon-32-ky-tu" --project Cmms.API

## 3. Chạy
    dotnet run --project Cmms.API

Mở http://localhost:5080/login.html. Swagger: http://localhost:5080/swagger
Trong Visual Studio: mở Cmms.slnx, đặt Cmms.API làm Startup Project, nhấn F5.

## File web nằm ở đâu
Toàn bộ cmms-project đã chép vào Cmms.API/wwwroot. Từ giờ sửa web ở đây.
Không mở file .html bằng cách nhấp đúp, vì sẽ không gọi được API.
- login.html: trang đăng nhập mới (Bootstrap + jQuery)
- js/auth.js: chặn trang khi chưa đăng nhập (đã gắn vào 9 trang cũ)

## Thử
Tài khoản admin, quanly, kythuat, nhanvien. Mật khẩu: Cmms@123

## Chưa làm
Các màn hình vẫn đọc dữ liệu từ localStorage, chưa lấy từ SQL.
Chưa phân quyền theo vai trò trên từng màn hình.
