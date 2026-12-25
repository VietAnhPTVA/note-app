# Thiết kế

Giao diện dựng theo skill [`ui-ux` của evondevKit](https://github.com/evondev/evondevKit).

- **Bộ mặt:** Soft. Sidebar trắng, card trắng nổi nhẹ trên nền xám nhạt. Dưới 1024px sidebar thành thanh điều hướng dưới.
- **Sắc:** Neutral, một màu nhấn. Nhấn là xanh lá `--primary: #15803d`, cho cảm giác tươi sáng.
- **Font:** Be Vietnam Pro cho toàn app, đổi ở `--app-font`.
- **Màu trạng thái:** hổ phách là quá hạn hoặc cần chú ý, đỏ chỉ cho xóa và lỗi nhập.
- **Không gian làm việc:** ô chọn Cá nhân hoặc tổ chức nằm đầu sidebar, trên màn hẹp là thanh trên cùng. Tài khoản và đăng xuất nằm trong cùng menu.
- **File:** `FileSection` dùng chung cho kho riêng và tổ chức. Tên file dài rút gọn ở giữa để còn thấy đuôi.
- **Chưa có dark mode.**

Hai chỗ cố ý khác skill:

- Giữ vòng focus khi dùng bàn phím, và viền ô tick đậm hơn, để đạt chuẩn tiếp cận.
- Ô chọn giờ là hai cột giờ, phút kèm gõ tay, không phải bánh xe cuộn vòng.

Màu chỉ khai trong khối `:root` của `src/index.css`.
