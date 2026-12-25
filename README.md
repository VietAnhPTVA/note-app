# Note

App ghi lại việc cần làm theo ngày, tháng, năm và nhắc những việc chưa xong vào khung giờ bạn tự chọn.

## Chạy dự án

Cần Node.js 22.12 trở lên.

```bash
npm install
npm run dev      # mở http://localhost:5173
npm test         # chạy test
npm run lint
npm run build
```

## Cấu trúc

- `src/lib`: logic thuần, gồm ngày tháng, sắp xếp việc, tính khung giờ nhắc và `store.ts` để lưu dữ liệu.
- `src/hooks`: nối dữ liệu với React.
- `src/components`: giao diện từng màn hình.

## Giới hạn hiện tại

- Dữ liệu nằm trong `localStorage` của trình duyệt, chưa đồng bộ giữa các thiết bị.
- Phải giữ app mở trong một tab thì mới nhắc đúng giờ. Muốn nhắc khi đã đóng app thì cần backend gửi Web Push.
- Chưa có đăng nhập và phần tổ chức.
