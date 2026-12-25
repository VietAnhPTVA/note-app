# Note

App ghi lại việc cần làm theo ngày, tháng, năm và nhắc những việc chưa xong vào khung giờ bạn tự chọn.

## Chạy dự án

Cần Node.js 22.12 trở lên.

```bash
npm install
npm run dev      # mở http://localhost:5173
npm test         # chạy test giao diện và backend
npm run lint
npm run build
```

`npm run dev` chạy cả giao diện (Vite) lẫn API (cổng 8787). Không cần cài database: lúc dev app dùng [PGlite](https://pglite.dev), là Postgres chạy ngay trong Node, và lưu dữ liệu ở thư mục `.data`. Xóa thư mục này là về dữ liệu trắng.

## Cấu trúc

- `server`: API viết bằng Hono.
  - `auth.ts`: đăng ký, đăng nhập, tổ chức và lời mời, dùng [Better Auth](https://better-auth.com).
  - `routes`: việc, khung giờ nhắc và danh sách tổ chức của người đang đăng nhập.
  - `db`: schema Drizzle và migration.
- `src/lib`: logic thuần, gồm ngày tháng, sắp xếp việc, tính khung giờ nhắc và `api.ts` để gọi backend.
- `src/hooks`: nối dữ liệu với React. `useSyncedList` cập nhật màn hình trước rồi mới lưu lên server.
- `src/components`: giao diện từng màn hình.

## Quyền trong tổ chức

| Việc | Thành viên | Quản trị viên | Chủ sở hữu |
| --- | --- | --- | --- |
| Xem, thêm, sửa, giao, tick, xóa việc chung | Có | Có | Có |
| Mời, xóa thành viên, đổi vai trò | | Có | Có |
| Xóa tổ chức | | | Có |

## Đổi cấu trúc database

Sửa `server/db/schema.ts`, chạy `npm run db:generate` rồi commit file migration mới. Server tự chạy migration lúc khởi động.

## Chạy production

Cần một Postgres và ba biến môi trường trong `.env.example`: `APP_URL`, `DATABASE_URL`, `BETTER_AUTH_SECRET`.

```bash
npm run build
NODE_ENV=production npm start   # phục vụ cả giao diện lẫn API, đổi cổng bằng PORT
```

Nên đặt sau một proxy có gửi header `X-Forwarded-For`. Thiếu header này thì giới hạn số lần thử đăng nhập tính chung cho mọi người, thay vì theo từng IP.

## Giới hạn hiện tại

- Phải giữ app mở trong một tab thì mới nhắc đúng giờ. Muốn nhắc khi đã đóng app thì cần thêm Web Push.
- Chưa gửi được email, nên chưa có quên mật khẩu, chưa xác minh email, và link mời phải tự gửi.
- Chưa chuyển được quyền chủ sở hữu tổ chức.
