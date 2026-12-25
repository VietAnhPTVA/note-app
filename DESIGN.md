# Thiết kế

Giao diện dựng theo skill [`ui-ux` của evondevKit](https://github.com/evondev/evondevKit).

- **Bộ mặt:** Soft. Sidebar trắng, card trắng nổi nhẹ trên nền xám nhạt. Dưới 1024px sidebar thành thanh điều hướng dưới.
- **Sắc:** Neutral, một màu nhấn. Nhấn là xanh lá `--primary: #15803d`, cho cảm giác tươi sáng.
- **Font:** Be Vietnam Pro cho toàn app, đổi ở `--app-font`.
- **Màu trạng thái:** hổ phách là quá hạn hoặc cần chú ý, đỏ chỉ cho xóa và lỗi nhập.
- **Không gian làm việc:** ô chọn Cá nhân hoặc tổ chức nằm đầu sidebar, trên màn hẹp là thanh trên cùng. Tài khoản và đăng xuất nằm trong cùng menu.
- **Bề rộng:** nội dung bám sidebar và giãn theo màn hình, dư chỗ thì thêm cột. Trang Ngày có ba mức: một cột, thêm cột phụ (lịch, sắp tới) từ 1024px, tách danh sách và trục giờ khi cột chính từ 56rem.
- **Nhãn việc:** ba chấm màu `--label-*` (xanh dương, tím, hồng), luôn có chữ đi kèm. Tránh hổ phách và đỏ vì đã là màu trạng thái.
- **Kéo thả** luôn có cách làm tương đương là sửa ngày trong form, cho bàn phím và điện thoại.
- **File:** `FileSection` dùng chung cho kho riêng và tổ chức. Tên file dài rút gọn ở giữa để còn thấy đuôi.
- **Chưa có dark mode.**

Hai chỗ cố ý khác skill:

- Giữ vòng focus khi dùng bàn phím, và viền ô tick đậm hơn, để đạt chuẩn tiếp cận.
- Ô chọn giờ là hai cột giờ, phút kèm gõ tay, không phải bánh xe cuộn vòng.

Màu chỉ khai trong khối `:root` của `src/index.css`.
