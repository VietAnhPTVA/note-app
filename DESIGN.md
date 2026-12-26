# Thiết kế

Giao diện dựng theo skill [`ui-ux` của evondevKit](https://github.com/evondev/evondevKit).

- **Bộ mặt:** Soft. Sidebar trắng, card trắng nổi nhẹ trên nền xám nhạt. Dưới 1024px sidebar thành thanh đầu trang và menu dưới.
- **Menu:** khai ở `src/lib/menu.ts`. Ngày luôn đứng đầu. Nhóm con chỉ dùng cho Lịch (Tuần, Tháng, Năm) và Cài đặt (Nhãn, Nhắc việc, Google Calendar, Tài khoản), các trang khác nằm ngay cấp một để mở bằng một lần bấm. Tìm việc cần làm và Ghi nhanh là thao tác, không phải trang, nên là nút icon ở đầu sidebar.
- **Menu điện thoại:** bốn mục và nút "Thêm". Lịch mở trang vừa xem gần nhất, đổi Tuần, Tháng, Năm bằng thanh chọn đầu trang.
- **Sắc:** Neutral, một màu nhấn. Nhấn là xanh lá `--primary: #15803d`, cho cảm giác tươi sáng.
- **Font:** Be Vietnam Pro cho toàn app, đổi ở `--app-font`.
- **Màu trạng thái:** hổ phách là quá hạn hoặc cần chú ý, đỏ chỉ cho xóa và lỗi nhập.
- **Không gian làm việc:** ô chọn Cá nhân hoặc nhóm nằm đầu sidebar, trên màn hẹp là thanh trên cùng. Tài khoản và đăng xuất nằm trong cùng menu.
- **Tên gọi:** giao diện viết "Nhóm". Trong code, API và database vẫn là `organization`, vì đó là tên của Better Auth.
- **Gửi lời mời:** Zalo và Messenger mở qua bảng chia sẻ của điện thoại, vì nút chia sẻ riêng của Zalo cần Official Account, của Messenger cần app Facebook. Máy tính không có bảng này đủ dùng nên chỉ có sao chép link và mã QR. Mã QR luôn đen trên nền trắng. Link chung cho cả nhóm đứng trên, lời mời riêng theo email đứng dưới, vì phần lớn nhóm gửi link vào một đoạn chat.
- **Tạo nhóm:** chọn mục đích trước rồi mới tới tên, vì mẫu điền sẵn tên. Chọn mẫu nào thì liệt kê đủ tên việc và nhãn sẽ được thêm, để không ai bất ngờ khi mở nhóm.
- **Bề rộng:** nội dung bám sidebar và giãn theo màn hình, dư chỗ thì thêm cột. Trang Ngày có ba mức: một cột, thêm cột phụ (lịch, sắp tới) từ 1024px, tách danh sách và trục giờ khi cột chính từ 56rem. Các trang ngoài Nhãn chia hai cột từ 80rem bằng `.columns`: Ý tưởng là danh sách và chi tiết, Vườn tập trung là đồng hồ và việc hôm nay, Tìm việc cần làm là bộ lọc và kết quả, Kho riêng là tài khoản và tài liệu, Thành viên là lời mời và danh sách. Nhãn là lưới thẻ. Hai cột bắt đầu cùng một hàng (cột nào có tiêu đề thì cột kia cũng có) và đáy bằng nhau: thẻ cuối của cột ngắn giãn ra. Riêng Tìm việc cần làm và Học tập khi đã có dữ liệu thì mỗi cột dài theo nội dung. Hẹp hơn thì về một cột.
- **Nhãn việc:** chấm màu chọn trong 18 màu `--label-*`, xếp hai hàng: chín màu tươi ở trên, chín sắc đậm hoặc nhạt hơn ở dưới. Đỏ và vàng gần với màu trạng thái, vài màu lại nhạt trên nền trắng, nên danh sách việc luôn ghi tên nhãn bên cạnh, không để màu tự nói.
- **Kéo thả** luôn có cách làm tương đương là sửa ngày trong form, cho bàn phím và điện thoại.
- **File:** `FileSection` dùng chung cho kho riêng và nhóm. Tên file dài rút gọn ở giữa để còn thấy đuôi.
- **Xem file:** bấm vào dòng là mở `FileViewer` toàn màn hình. Đóng, tên, chia sẻ, tải xuống ở trên; chuyển ảnh hoặc trang và phóng to ở dưới, vừa tầm ngón cái. Vuốt và chụm hai ngón luôn có nút tương đương. Nút Chia sẻ chỉ hiện trên máy cảm ứng, giống phần mời nhóm. Trang PDF luôn nền trắng ở cả hai giao diện.
- **Trang Tuần:** lưới bảy ngày theo giờ khi đủ rộng, hẹp hơn thì thành danh sách theo ngày.
- **Buổi học:** nền pha nhạt màu của môn, không có ô tick, để không lẫn với việc. Trang Tuần tô kín các giờ có học, trang Tháng không hiện buổi học để còn chỗ cho việc, lịch thi và deadline.
- **Form việc:** thêm việc chung không hỏi môn học. Môn chọn ở nút thêm deadline, lịch thi trong trang Học tập, và khi sửa việc đã gắn môn.
- **Vườn tre ở đầu trang Ngày:** mỗi ngày trong tuần là một cây, mỗi việc là một đốt mọc lên từ mầm lá ở gốc, xong thì đốt đậm, chưa xong thì xanh nhạt, không dùng viền nét đứt vì ngày một việc trông như ô trống. Ngày trống chỉ có mầm. Rê chuột vào cây hiện "Xong 0/1 việc". Tiêu đề trang là số việc còn lại, vì đó là điều cần biết đầu tiên. Màu cảnh khai ở `--sky`, `--hill`, `--bamboo*`, có bản ngày và đêm, dùng ở đây và trang Vườn tập trung. Khóm tre ở chân trang chỉ là hình trang trí.
- **Việc tiếp theo:** thẻ nổi nhất trang Ngày. Chọn việc có giờ sắp tới, rồi việc không đặt giờ, rồi việc đã qua giờ (`getNextTask`). Ngày trống thì thẻ gợi ý vài việc cá nhân, bấm là thêm.
- **Việc quá hạn:** gộp một dòng ở trang Ngày, để nợ cũ không đẩy việc hôm nay xuống dưới. Màn rộng mở tại chỗ, điện thoại mở bảng trượt.
- **Dòng việc:** màn rộng thì icon làm ngay, sửa, xóa chỉ hiện khi rê chuột hoặc đi bằng bàn phím. Dưới 1024px dòng không có icon, bấm vào việc là mở bảng trượt có đủ Đã xong, Làm ngay, Sửa, Để mai, Xóa. Làm ngay chỉ có ở việc hôm nay của riêng mình: sang trang Vườn tập trung với việc chọn sẵn, chưa tự chạy. Đang có phiên chạy dở cho việc khác thì hỏi trước khi dừng.
- **Vạch ngăn giữa các việc:** nét liền 1px màu `--divider`, bắt đầu từ mép chữ chứ không kẻ hết dòng. Nét đứt dành cho ô chưa chọn.
- **Trang Ngày ở điện thoại:** danh sách nằm thẳng trên nền, chỉ khung vườn tre, việc tiếp theo và dòng quá hạn là có nền. Việc đã xong gập lại. Ô thêm việc dính trên menu dưới, bấm vào mở bảng trượt.
- **Bảng trượt (`Sheet`):** nằm sát mép dưới, tự nâng lên khi bàn phím ảo mở. Các bảng chọn ngày, giờ, nhãn bên trong mở lên trên.
- **Ghi nhanh một câu:** ô tên việc của việc mới hiểu câu như "mai 3h chiều nộp báo cáo", bằng quy tắc ở `src/lib/quick-add.ts`, chạy trên máy người dùng. Quy tắc có lúc hiểu sai, nên ngày, giờ, nhãn đọc được luôn hiện thành từng ô bấm để sửa, và có nút "Không tách ngày giờ". Trong câu và trong ô, sửa cái nào sau thì dùng cái đó. Ô chưa chọn thì viền nét đứt. Ưu tiên, lặp lại, mô tả, checklist nằm sau một nút, trừ khi đã có giá trị. Ở trang Ngày màn rộng, form chỉ là một ô cho tới khi bấm vào.
- **Dọn dẹp công việc:** thẻ nền `--feature` ở đầu trang Ngày, bấm vào là trang riêng không có trong menu. Mỗi lần một việc, không hiện cả danh sách, vì danh sách dễ bị lướt qua. Cột bên cạnh luôn cho thấy ngày mai đang có gì. Dời từ ba lần thì hỏi việc còn cần làm không và gợi ý chia nhỏ. Quyết định nào cũng lưu ngay và hoàn tác được.
- **Bảng chọn khi được nhắc:** bấm vào thông báo của một việc là mở, vì iPhone không cho đặt nút trên thông báo web. Android và Chrome có sẵn hai nút Đã xong và Hoãn 1 tiếng, là mức tối đa Chrome cho phép. Mức hoãn nào cũng ghi sẵn giờ sẽ nhắc lại. Hoãn chỉ dời lời nhắc, Để mai mới đổi ngày của việc. Điện thoại thì bảng nằm sát mép dưới, vừa tầm ngón cái.
- **Mời bật thông báo:** hộp thoại, vì người mới đặt giờ xong mà không được nhắc sẽ tưởng app hỏng. Ghi tên và giờ của việc sắp tới để thấy ngay ích lợi. Chỉ gọi hộp xin quyền của trình duyệt sau khi bấm Bật thông báo, vì đã bị chặn thì app không hỏi lại được. iPhone chưa thêm app vào màn hình chính, trình duyệt đang chặn hoặc không hỗ trợ thì cùng hộp thoại đó chỉ cách làm.
- **Mất mạng:** một dòng ở đầu trang ghi giờ của dữ liệu đang xem, màu trung tính vì vàng dành cho việc cần chú ý. Các nút vẫn trông như thường, bấm vào mới báo cần có mạng, vì làm mờ hết thì app trông như bị hỏng. Ô thêm việc ở trang Ngày ẩn đi để danh sách lên đầu, trừ khi đang gõ dở. Các form khác giữ chữ đã gõ và khóa nút lưu.
- **Trang Vườn tập trung:** cây tre là đồng hồ, cứ năm phút mọc một đốt, đốt nhạt là thời gian còn lại. Phút lẻ cũng thành một đốt nên phiên 2 phút vẫn có cây, phiên dài thì đốt ngắn lại cho vừa khung. Chọn số phút bằng mức bấm nhanh hoặc tự nhập, chỉ hiện khi chưa chạy. Hết phiên thì lá xòe trên ngọn và vài lá bay ra khoảng một giây. Mỗi phiên đã xong trong ngày là một cây nhỏ hai bên. Phiên bỏ dở vẫn cộng số phút nhưng không thành cây. Xong phiên thì hỏi "Việc này xong chưa?" ngay dưới cây, lúc đó không hiện thông báo nổi để không che cây. Ở điện thoại, cảnh tre dính vào thanh đầu trang như trang Ngày. Màn không đủ rộng cho cột việc bên cạnh thì chọn việc bằng nút ngay dưới đồng hồ. Màn thấp thì cây nhỏ lại để thấy nút Bắt đầu.
- **Trang Học tập:** một thẻ nền `--feature` cho mục gần nhất chưa xong, dưới là một danh sách chung cho lịch thi và deadline, xếp theo ngày và cùng một khung dòng: ô ngày, nội dung, số ngày còn lại, ô tick. Số ngày đổi sang hổ phách khi còn từ 3 ngày trở xuống. Sửa và xóa nằm trong hộp thoại, bấm vào dòng để mở, nên dòng không có icon. Cả trang chỉ có một nút Thêm. Dưới 80rem, Sắp tới và Môn học là hai tab, từ 80rem là hai cột. Ngày giờ, phòng thi, số báo danh dùng chữ màu chính.
- **Trang Thống kê:** hai tab Công việc và Tập trung, vì một bên đếm việc, một bên đếm giờ. Tuần, Tháng ở đầu trang áp dụng cho cả tab. Ở không gian nhóm không có tab Tập trung vì đó là dữ liệu riêng.
- **Biểu đồ thống kê:** một màu nhấn, số ghi thẳng trên cột nên không cần chú thích màu hay tooltip. Dưới cột ghi đủ khoảng ngày của tuần và "8/20 việc", để đọc được mà không cần câu giải thích. Màn hẹp thì đổi thành thanh ngang, mỗi kỳ một hàng.
- **Nút Ghi nhanh:** nằm cạnh nút tìm việc ở đầu sidebar, ở điện thoại là trên thanh đầu trang, để ghi được từ mọi trang. Mở ra là ghi việc, đổi sang ý tưởng thì giữ câu đang gõ. Mở từ trang Ý tưởng thì chọn sẵn ý tưởng.
- **Góp ý:** nằm cuối menu, trên điện thoại là cuối bảng Thêm. Là hộp thoại chứ không phải trang, để gửi kèm được trang đang xem. Ghi rõ những gì gửi kèm.
- **Chân trang:** có ở web, màn đăng nhập và các trang công khai: năm, tên app, ba link Giới thiệu, Quyền riêng tư, Điều khoản. Góp ý và Ủng hộ tác giả đã có ở menu nên không lặp lại. Trên web có một khóm tre nhỏ đứng giữa, cùng hàng với dòng bản quyền và ba link, đung đưa nhẹ, đứng yên khi máy bật giảm chuyển động. Điện thoại không có chân trang vì đã có menu dưới, dòng bản quyền và ba link nằm cuối bảng Thêm.
- **Ủng hộ tác giả:** nằm ở chân sidebar, trên điện thoại là cuối bảng Thêm. Người dùng tự bấm mới mở, không có banner hay lời nhắc. Không tặng lại huy hiệu hay tính năng nào, vì Google Play coi đó là bán hàng trong app.
- **Ý tưởng:** mỗi dòng luôn hiện hướng tiếp theo, không cần mở ra mới nhớ phải làm gì.
- **Google Calendar:** nằm trong nhóm Cài đặt vì chỉ cài một lần. Mất kết nối thì mới có banner ở mọi trang.
- **Xóa tài khoản:** nằm ở trang Tài khoản chứ không ở menu tài khoản, để không bấm nhầm lúc đăng xuất. Hộp xác nhận ghi tên từng nhóm đang làm chủ và ai sẽ nhận nhóm đó.
- **Trang công khai:** Giới thiệu, Quyền riêng tư, Điều khoản là HTML tĩnh, dùng chung màu và card với app. Từ 64rem, hai trang văn bản có mục lục đứng yên bên trái. Có phần tiếng Anh ngắn cho người duyệt của Google.
- **Trang Giới thiệu:** nói với người dùng cá nhân, giới thiệu là app lịch việc chứ không phải app Pomodoro. Mở đầu bằng cảnh vườn tre, rồi bốn bước theo một ngày: ghi, được nhắc, làm, dọn dẹp. Học tập và Nhóm nằm cuối vì không phải tệp chính. Ảnh `about-*.webp` chụp từ app thật với dữ liệu mẫu, đổi giao diện các màn đó thì chụp lại.
- **Logo:** dấu tick ghép từ một lá tre và thân tre ba đốt, trên nền `--primary` của giao diện sáng. Bản gốc là `favicon.svg`, giữ nguyên màu ở cả hai giao diện.
- **Icon cài app:** vẽ từ `favicon.svg`. Bản maskable và bản iOS có nền tràn viền, vì hệ điều hành tự cắt góc. `badge.png` chỉ có màu trắng, vì Android chỉ lấy hình khối.
- **Dark mode:** nền xám đen, tầng nổi sáng dần, màu nhấn sáng hơn để giữ tương phản. Đổi trong menu tài khoản: Sáng, Tối, Theo máy.

Ba chỗ cố ý khác skill:

- Giữ vòng focus khi dùng bàn phím, và viền ô tick đậm hơn, để đạt chuẩn tiếp cận.
- Ô chọn giờ là hai cột giờ, phút kèm gõ tay, không phải bánh xe cuộn vòng.
- Giao diện mặc định là Sáng, không tự theo máy, vì app chọn hướng sáng sủa.

Màu chỉ khai trong hai khối `:root` (sáng và tối) đầu file `src/index.css`.
