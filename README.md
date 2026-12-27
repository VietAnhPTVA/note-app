# BusyBamboo

App ghi lại việc cần làm theo ngày, tháng, năm và nhắc những việc chưa xong vào khung giờ bạn tự chọn. Có kho riêng đã mã hóa cho tài khoản, mật khẩu, tài liệu cá nhân, và nơi lưu tài liệu chung cho nhóm.

## Chạy dự án

Cần Node.js 22.12 trở lên.

```bash
npm install
npm run dev      # mở http://localhost:5173
npm test         # chạy test giao diện và backend
npm run lint
npm run build
npm run test:e2e # mở thử từng trang của bản build bằng Chrome
```

`npm run dev` chạy cả giao diện (Vite) lẫn API (cổng 8787). Không cần cài database: lúc dev app dùng [PGlite](https://pglite.dev), là Postgres chạy ngay trong Node, và lưu dữ liệu ở thư mục `.data`. Xóa thư mục này là về dữ liệu trắng.

## Cấu trúc

- `server`: API viết bằng Hono.
  - `auth.ts`: đăng ký, đăng nhập, nhóm và lời mời, dùng [Better Auth](https://better-auth.com).
  - `google`: đồng bộ Google Calendar. `client.ts` gọi API, `event.ts` đổi giữa việc và sự kiện, `sync.ts` so hai bên.
  - `routes`: việc, nhãn, môn học, ghi chú theo ngày, ý tưởng, khung giờ nhắc, đăng ký push, danh sách nhóm, kho riêng và tài liệu của nhóm.
  - `db`: schema Drizzle và migration.
- `shared`: giới hạn dung lượng và giá trị của màu nhãn, ưu tiên, lặp lại, trạng thái ý tưởng, dùng chung cho giao diện và API.
- `src/lib`: logic thuần, gồm ngày tháng, sắp xếp việc, tính khung giờ nhắc và `api.ts` để gọi backend. Backend dùng lại `date`, `tasks`, `repeat`, `reminders` để nhắc, nên các file này import kèm đuôi `.ts` và không đụng tới DOM.
- `src/lib/place.ts`: trang, ngày và nhóm đang xem nằm trên URL (`?view=week&date=2026-12-30&org=…`) để tải lại trang vẫn ở chỗ cũ và nút Back lùi về trang trước. Đổi ngày trong cùng một trang không thêm bước Back.
- `public/sw.js`: service worker hiện thông báo và giữ giao diện để mở app khi mất mạng.
- `src/hooks`: nối dữ liệu với React. `useSyncedList` cập nhật màn hình trước rồi mới lưu lên server.
- `src/components`: giao diện từng màn hình.

## Kiểm tra trước khi merge

`.github/workflows/ci.yml` chạy trên mỗi pull request: lint, test, build, kiểm tra schema có migration đi kèm, rồi chạy bản build với Postgres thật và mở từng trang bằng Chrome. Trang nào có lỗi JavaScript hoặc bị CSP chặn thì không qua.

- Render chỉ deploy khi CI trên `main` đã qua (`autoDeployTrigger` trong `render.yaml`).
- `server/class-names.test.ts` báo khi giao diện dùng một class không có trong CSS.
- Thêm trang mới thì thêm tên vào `VIEWS` trong `e2e/smoke.spec.ts`.

## Bảo mật

- **Header** (`server/security.ts`): CSP chỉ cho chạy script của app, không cho trang khác nhúng app. Dùng dịch vụ ngoài (font, ảnh, script, API gọi từ trình duyệt) thì phải thêm địa chỉ vào đây. Lúc `npm run dev` không có các header này, nên hãy thử bằng `npm run test:e2e`.
- **Số lần thử** (`RATE_LIMITS` trong `server/auth.ts`): mỗi IP sai mật khẩu 10 lần thì đợi 5 phút. Chỉ chạy ở production, đếm trong bộ nhớ nên khởi động lại là đếm lại.
- **Cỡ dữ liệu**: mỗi yêu cầu tối đa 1 MB, trừ hai đường tải file lên.

## Việc lặp lại lưu thế nào

- Một chuỗi lặp lại là một dòng `task` có `repeat`. Giao diện tự tính các lần lặp (`src/lib/repeat.ts`), database không lưu trước từng ngày.
- Lặp nhiều thứ trong tuần lưu là `weekly:1,3,5`, số theo `Date.getDay()`, và ngày bắt đầu luôn thuộc một trong các thứ đó.
- Lần nào được tick, sửa, dời hay xóa riêng thì mới có dòng của nó, trỏ về chuỗi bằng `series_id` và `series_date`.
- Sửa hoặc xóa "từ lần này trở đi" thì cắt chuỗi cũ tại ngày đó, các lần trước giữ nguyên.
- Lần đã qua mà chưa tick chỉ tính quá hạn khi đó là lần gần nhất và hôm nay không có lần mới. Các lần còn lại ghi “Bỏ lỡ”.

## Ý tưởng hoạt động thế nào

- Nút "Ghi nhanh" có ở mọi trang, chọn ghi thành việc hoặc ý tưởng. Ý tưởng luôn thuộc về cá nhân, kể cả khi đang mở không gian nhóm.
- Mỗi ý tưởng có các bước, lưu chung một dòng trong bảng `idea`. Lên lịch một bước thì tạo ra một việc và bước đó giữ `taskId`.
- Bước đã lên lịch thì ô tick chính là ô tick của việc. Việc bị xóa thì bước trở lại như chưa lên lịch.

## Lịch học, lịch thi, deadline

- Mỗi môn là một dòng trong bảng `course`, kèm các buổi học hằng tuần và những buổi được nghỉ. Giao diện tự tính ra từng ngày (`src/lib/courses.ts`). Môn học chỉ có ở không gian cá nhân.
- Deadline là việc có `course_id`, kỳ thi là việc có `exam` (phòng, số báo danh, số phút). Nhờ vậy cả hai có sẵn nhắc việc, kéo thả, tìm kiếm.
- Khung giờ nhắc báo thêm kỳ thi của ngày mai. Kỳ thi đã qua không tính là quá hạn và không tính vào thống kê.
- Xóa môn thì mất lịch học, deadline và lịch thi vẫn còn trong danh sách việc.

## Lịch sử của việc

`server/task-history.ts` ghi lúc tick xong (`completed_at`) và số lần bị dời sang ngày muộn hơn (`postponed_count`). Dời về ngày sớm hơn thì trừ lại một lần, để Hoàn tác không bị tính. Màn Dọn dẹp công việc dùng `postponed_count` để hỏi lại việc đã dời từ ba lần. Chưa nơi nào dùng `completed_at`.

## Xem app khi mất mạng

Mất mạng, máy chủ lỗi hoặc đang khởi động lại thì app vẫn mở và xem được dữ liệu của lần tải trước, nhưng chưa thêm, sửa được.

- **Giao diện:** lúc build, `vite-offline.ts` ghi danh sách file (khoảng 0,8 MB) vào `dist/sw.js`. Trang HTML luôn hỏi máy chủ trước, tối đa 4 giây, nên vừa deploy xong là lần mở kế tiếp thấy bản mới. JS, CSS, font có mã trong tên nên lấy từ máy. Lúc dev không lưu gì.
- **Dữ liệu:** React Query được chép xuống IndexedDB (`src/lib/offline-store.ts`), giữ 14 ngày kể từ lần tải được gần nhất. Danh sách cần lưu là `SAVED_PATHS`. Đổi cấu trúc dữ liệu của các API này thì tăng `DATA_VERSION`.
- **Không lưu trên máy:** kho riêng, tài liệu, mã phiên đăng nhập.
- **Biết đang mất mạng** nhờ kết quả của từng lần gọi API (`src/lib/connection.ts`), vì trình duyệt chỉ biết có Wi-Fi hay không. Thao tác mới có lưu dữ liệu thì phải kiểm tra `isOffline()` trước khi đổi màn hình, `useSyncedList` đã làm sẵn.
- **Đăng xuất** thì xóa ngay dữ liệu trên máy. Đang mất mạng thì app ghi nhớ và báo máy chủ ở lần mở kế tiếp có mạng (`src/lib/sign-out.ts`).

Thử trên máy: `npm run build`, đặt `APP_URL=http://localhost:8787` rồi `npm start`, mở địa chỉ đó, đăng nhập, sau đó tắt máy chủ và tải lại trang.

## Thống kê tính thế nào

- Tính theo ngày của việc, không theo lúc tick, và chỉ tính đến hết hôm nay. Lần lặp đã qua mà chưa tick tính là chưa xong.
- Chuỗi ngày đếm những ngày xong hết việc trong 12 tháng qua. Ngày không có việc được bỏ qua, hôm nay chưa xong thì chưa làm đứt chuỗi.
- Giao diện tự tính từ danh sách việc (`src/lib/stats.ts`), không có API riêng.

## Trang thống kê cho admin

Trang Thống kê người dùng nằm cuối menu, chỉ tài khoản có email trùng với biến `ADMIN_EMAIL` mới thấy. Máy chủ kiểm tra quyền ở từng lần gọi số liệu và danh sách (`server/routes/admin.ts`), nên mở thẳng địa chỉ cũng không xem được.

- **Bật:** đăng ký tài khoản trước, rồi điền `ADMIN_EMAIL` ở mục Environment của Render (ở máy thì trong `.env`). Điền rồi thì không ai đăng ký mới bằng email này được, vì app chưa xác minh email. Không ghi email này vào repo.
- **Đếm lượt mở app:** bảng `app_visit` giữ mỗi người một dòng mỗi ngày, kèm việc có mở từ màn hình chính không. Ngày tính theo giờ Việt Nam. Bảng này không tính vào dung lượng của người dùng.
- **Còn mở app sau 3, 7 ngày:** trong số người đăng ký đã đủ chừng đó ngày, bao nhiêu người có mở app từ ngày thứ 3, thứ 7 trở đi. Ai đăng ký trước khi có bảng `app_visit` thì không tính.
- **Danh sách người dùng:** tên, email, ngày đăng ký, ngày mở app gần nhất, chỉ để xem. Từ khóa tìm gửi bằng POST để email không nằm trong log đường dẫn.
- Không trả về việc, ghi chú hay nội dung nào của người dùng (`server/admin-stats.ts`). Tài khoản admin không nằm trong số liệu và danh sách.

## Quyền trong nhóm

| Việc | Thành viên | Quản trị viên | Chủ sở hữu |
| --- | --- | --- | --- |
| Xem, thêm, sửa, giao, tick, xóa việc chung | Có | Có | Có |
| Thêm, sửa, xóa nhãn chung | Có | Có | Có |
| Xem, tải lên, tải xuống tài liệu | Có | Có | Có |
| Xóa tài liệu | Chỉ file mình tải lên | Có | Có |
| Tạo, tắt link mời chung | | Có | Có |
| Mời, xóa thành viên, đổi vai trò | | Có | Có |
| Xóa nhóm | | | Có |

Mỗi nhóm có tối đa một link mời chung (bảng `organization_link`). Ai có link cũng vào được với vai trò thành viên, trong 7 ngày hoặc tới khi bị tắt, tối đa 100 người. Xóa một thành viên không tự tắt link.

## Mẫu khi tạo nhóm

- Nội dung bốn mẫu (Bài tập lớn, Ở ghép, Cặp đôi, Gia đình) nằm trong `shared/group-templates.ts`. Thêm mẫu thì thêm ở đó và chọn icon trong `GroupTemplateField.tsx`.
- Máy chủ thêm nhãn và việc mẫu trong một lần, chỉ khi nhóm còn trống. Thêm xong thì chúng là nhãn và việc bình thường, không còn liên quan tới mẫu.

## Kho riêng được bảo vệ thế nào

- Dữ liệu mã hóa ngay trong trình duyệt bằng AES-256-GCM, kể cả tên ứng dụng và tên file. Máy chủ chỉ giữ bản đã mã hóa nên lộ database cũng không đọc được.
- Khóa dữ liệu được bọc bằng mật khẩu chính (PBKDF2-SHA256, 600.000 vòng) và bằng mã khôi phục. Mất cả hai thì không ai mở lại được, chỉ còn cách xóa kho.
- Khóa chỉ nằm trong bộ nhớ của tab: tải lại trang, đăng xuất hoặc 5 phút không dùng thì kho tự khóa.
- Cần mở app bằng https hoặc localhost, vì trình duyệt không cho mã hóa trên http thường.
- Không chống được trường hợp máy người dùng có mã độc, hoặc máy chủ bị chiếm và gửi về giao diện đã bị sửa.

Tài liệu của nhóm không mã hóa kiểu này. Quyền xem do máy chủ kiểm tra, nên người quản trị database đọc được.

## Xem file trong app

Dùng chung cho kho riêng và tài liệu của nhóm. Trình duyệt tải nội dung về, giải mã nếu là kho riêng, rồi tự hiển thị. Không gửi file cho dịch vụ nào khác.

| Loại | Cách xem |
|---|---|
| JPG, PNG, WebP, GIF, AVIF, BMP | Phóng to, vuốt qua ảnh kế tiếp. HEIC chỉ xem được trên trình duyệt hỗ trợ, như Safari |
| PDF | PDF.js vẽ từng trang khi cuộn tới, chỉ nạp thư viện khi mở PDF đầu tiên. PDF có mật khẩu thì phải tải xuống |
| Chữ và mã nguồn (`src/lib/preview.ts`) | Hiện nguyên chữ, tối đa 500 KB đầu |
| Còn lại, gồm Word, Excel, SVG | Chỉ tải xuống |

- File do thành viên tải lên là nội dung không tin cậy. API luôn trả `application/octet-stream` dạng tải xuống, giao diện tự chọn cách hiện theo danh sách đuôi file cố định. HTML chỉ hiện dạng chữ, SVG không mở vì chứa được script.
- Ảnh thu nhỏ do trình duyệt của người tải lên tạo (khoảng 10 KB, cột `thumbnail`), nên máy chủ không phải xử lý ảnh. Ở kho riêng thì ảnh này cũng mã hóa. File tải lên trước khi có tính năng này chỉ hiện icon.

Mỗi file tối đa 10 MB, đổi trong `shared/limits.ts`. File nằm trong Postgres.

## Giới hạn dung lượng

Mỗi tài khoản có 20 MB, tính cả file trong Kho riêng lẫn việc, ý tưởng, ghi chú, lịch học, phiên tập trung (`server/quota.ts`). Mỗi nhóm có 20 MB riêng, không trừ vào ai. Mỗi người làm chủ tối đa 5 nhóm. Ba mức này nằm trong `shared/limits.ts`. Người dùng xem đã dùng bao nhiêu ở trang Tài khoản, Kho riêng và Tài liệu của nhóm.

- **Hết chỗ thì không xóa gì cả.** App chỉ từ chối thêm mới, xem, tải xuống và xóa vẫn như thường.
- **File bị từ chối trước.** Đủ 20 MB là không tải thêm file được, nhưng còn thêm được 2 MB việc và ghi chú, rồi thêm 1 MB nữa để sửa và tick việc đang có. Nhờ vậy lưu nhiều file không làm mất chỗ ghi việc.
- **Đồng bộ Google Calendar** tạm dừng khi hết chỗ, có chỗ lại thì tự chạy tiếp.

Cho riêng một tài khoản mức khác, ví dụ 200 MB, có hiệu lực ngay:

```sql
insert into storage_limit (user_id, megabytes)
select id, 200 from "user" where email = 'ten@example.com'
on conflict (user_id) do update set megabytes = excluded.megabytes;
```

Xóa dòng đó thì tài khoản về lại mức chung.

## Quên mật khẩu và gửi email

- Link đặt lại mật khẩu dùng một lần, hết hạn sau 1 giờ. Đổi xong thì mọi thiết bị bị đăng xuất. Mật khẩu chính của kho riêng không liên quan và không đổi.
- Chưa cài gửi email thì email in ra terminal đang chạy `npm run dev`, mở link ở đó để thử với email bất kỳ.
- Có hai cách gửi thật: Google Apps Script (bên dưới, chạy được trên Render miễn phí) hoặc SMTP (điền các biến `SMTP_*`). Lúc khởi động, log báo ngay "Gửi email: đã kết nối" hoặc lý do chưa kết nối được.
- Màn hình luôn trả lời giống nhau dù email có tài khoản hay không. Gửi lỗi thì chỉ ghi ở log máy chủ.
- Thư có thể vào mục Thư rác vì gửi từ Gmail mới và link dẫn tới tên miền dùng chung `onrender.com`. Cách chắc hơn là mua domain riêng, cho app chạy ở đó và gửi thư từ domain đó có SPF, DKIM, DMARC.

Gửi từ Gmail bằng Apps Script:

1. Đăng nhập Gmail dùng để gửi, mở [script.new](https://script.new), xóa hết mã có sẵn rồi dán nội dung `scripts/gmail-sender.gs`. Bấm lưu.
2. Chọn hàm `setup` ở thanh trên, bấm Run và đồng ý cấp quyền. Google cảnh báo app chưa xác minh vì script do chính bạn viết: chọn Advanced rồi đi tiếp. Khóa hiện ở Execution log.
3. Bấm Deploy, New deployment, loại Web app. Chọn Execute as: **Me**, Who has access: **Anyone**. Chép địa chỉ kết thúc bằng `/exec`.
4. Điền địa chỉ vào `MAIL_SCRIPT_URL`, khóa vào `MAIL_SCRIPT_KEY`, ở Render là mục Environment.

Ai có khóa này đều gửi được email từ Gmail đó, nên giữ như mật khẩu. Lộ thì xóa `KEY` ở Project Settings, Script Properties, chạy lại `setup` rồi điền khóa mới. Gmail thường gửi được 100 người nhận mỗi ngày bằng cách này. Sửa mã thì vào Deploy, Manage deployments, Edit rồi chọn New version để giữ nguyên địa chỉ.

## Góp ý

Người dùng bấm Góp ý ở cuối menu, nội dung gửi qua email tới `CONTACT_EMAIL` (`shared/public-pages.ts`), không lưu trong database.

- Góp ý chỉ để đọc, app không hứa trả lời. Email người gửi nằm trong nội dung thư, phòng khi cần hỏi thêm.
- Mỗi người gửi tối đa 5 góp ý, cả app tối đa 50 trong 24 giờ (`server/routes/feedback.ts`), để còn lượt gửi link đặt lại mật khẩu. Số đếm nằm trong bộ nhớ nên khởi động lại máy chủ là đếm lại.

## Ủng hộ tác giả

Nút ở chân sidebar mở ảnh có mã QR chuyển khoản. Đổi tài khoản nhận thì thay ảnh `src/assets/support-qr.jpg` và sửa `ACCOUNT` trong `src/components/SupportDialog.tsx`. App không biết ai đã chuyển.

## Xóa tài khoản

Người dùng tự xóa ở Cài đặt, Tài khoản, phải nhập lại mật khẩu (`server/routes/account.ts`).

- Dữ liệu cá nhân, kho riêng, phiên đăng nhập và đăng ký nhắc việc bị xóa theo nhờ khóa ngoại `on delete cascade`. Bảng mới có dữ liệu của người dùng thì cũng cần khóa ngoại này.
- Đang kết nối Google thì app thu hồi quyền. Lịch BusyBamboo bên Google giữ nguyên.
- Việc và tài liệu trong nhóm ở lại. Chủ sở hữu duy nhất xóa tài khoản thì quyền chuyển cho quản trị viên vào sớm nhất, không có thì thành viên vào sớm nhất. Nhóm chỉ có một mình thì xóa luôn.

## Đồng bộ Google Calendar

Bật tính năng (làm một lần):

1. Vào [Google Cloud Console](https://console.cloud.google.com/), tạo project mới rồi bật [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) cho project đó.
2. Mở [Google Auth Platform](https://console.cloud.google.com/auth/overview), bấm Get started. Ở phần Audience chọn **Personal** nếu chỉ mình bạn dùng: không phải xác minh app và kết nối không bị hết hạn sau 7 ngày. Loại này chỉ cho đúng tài khoản Google đã tạo ra nó, và không đổi sang loại khác được, nên lúc mở cho người khác thì tạo project mới loại External.
3. Tạo client loại **Web application**, mục Authorized redirect URIs điền `http://localhost:5173/api/google-calendar/callback`. Khi deploy thì thêm địa chỉ thật, cùng đường dẫn.
4. Chép Client ID và Client secret vào `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` trong `.env`. Google chỉ hiện secret một lần, và không gửi secret này cho ai.
5. Chạy lại `npm run dev`, mở Cài đặt trong menu, chọn Google Calendar rồi bấm kết nối.

Mở cho mọi người dùng (project loại External):

1. Ở [Branding](https://console.cloud.google.com/auth/branding) điền tên app, email hỗ trợ, email liên hệ, rồi ba link: trang chủ `<địa chỉ app>/about`, chính sách `<địa chỉ app>/privacy`, điều khoản `<địa chỉ app>/terms`. Authorized domains là tên miền của app.
2. Ở [Audience](https://console.cloud.google.com/auth/audience) bấm Publish app.
3. Muốn màn hình xin quyền hiện tên và logo thì Google phải xác minh app, và trước đó phải xác minh địa chỉ app ở [Search Console](https://search.google.com/search-console) (loại URL prefix). Chép file `google….html` được cấp vào thư mục `public`, hoặc đặt `VITE_GOOGLE_SITE_VERIFICATION` là phần `content` của thẻ meta, rồi deploy lại.

Cách hoạt động:

- App chỉ xin quyền `calendar.app.created`: tạo lịch riêng tên BusyBamboo và chỉ đọc, sửa trong lịch đó.
- Đồng bộ hai chiều việc cá nhân: tên, ngày, giờ, mô tả, lặp lại, đã xong (dấu ✓ trước tên). Sửa trong app thì lên Google sau vài giây, sửa ở Google thì về app sau khoảng một phút, miễn là máy chủ đang chạy.
- Mỗi việc nhớ trạng thái hai bên ở lần trước (bảng `google_event`) nên biết từng trường do bên nào đổi. Cùng một trường mà hai bên cùng đổi thì giữ bên app. Xóa ở Google thì xóa việc trong app, trừ khi việc vừa được sửa trong app.
- Deadline và lịch thi là việc nên cũng đồng bộ. Phòng, số báo danh, thời gian làm bài chỉ đưa lên, sửa ở Google thì app không đổi. Buổi học hằng tuần không lên Google.
- Chỉ đưa lên việc từ 30 ngày trước ngày kết nối. Nhãn, ưu tiên, checklist và việc của nhóm không lên Google.
- Kiểu lặp lại app chưa có (ví dụ hai tuần một lần) thì không thành việc, tên sự kiện hiện ở trang Google Calendar.
- Refresh token được mã hóa bằng `BETTER_AUTH_SECRET`. Đổi secret này thì phải kết nối lại.

## Trang công khai

`about.html`, `privacy.html`, `terms.html` mở ở `/about`, `/privacy`, `/terms`, xem được khi chưa đăng nhập và không cần JavaScript. Phần chung nằm trong `partials`, email liên hệ nằm trong `vite-html.ts`.

Thêm loại dữ liệu mới, đổi quyền Google hay đổi nhà cung cấp máy chủ thì phải sửa `privacy.html` và ngày cập nhật ở đầu trang.

## Nhắc việc khi đã đóng app

- Bật ở trang Nhắc việc, riêng trên từng thiết bị. Đầu mỗi phút máy chủ xét các lời nhắc theo múi giờ của thiết bị rồi gửi qua Web Push (`server/reminders.ts`).
- Máy chưa bật mà có việc đặt giờ sắp tới thì app mời bật (`src/lib/push-invite.ts`), nên người mới được hỏi ngay sau việc có giờ đầu tiên. Bấm Để sau thì một tuần sau mời thêm một lần rồi thôi. Tự tắt hoặc không cho phép thì không mời nữa, bỏ chặn rồi mới mời lại. Số lần mời lưu trong `localStorage` của từng máy.
- Có năm loại, tính ở `src/lib/reminders.ts` và dùng chung cho máy chủ lẫn app đang mở:
  - Nhắc tổng hợp việc chưa xong, vào khung giờ tự đặt.
  - Báo giờ từng việc: trước 10 phút, đổi được thành đúng giờ, 30 phút, 1 tiếng hoặc tắt. Việc thêm khi đã qua mốc báo trước thì báo đúng giờ.
  - Nhắc lại việc đã hoãn, vào giờ người dùng chọn. Giờ hẹn nằm ở bảng `reminder_snooze`, kèm ngày giờ của việc lúc hoãn: việc đổi ngày giờ hoặc đã xong thì thôi nhắc lại.
  - Dọn dẹp công việc: 21:00, đổi giờ hoặc tắt được, chỉ gửi khi còn việc cá nhân chưa xong. Trùng giờ với nhắc tổng hợp thì gộp làm một, bấm vào mở màn Dọn dẹp công việc.
  - Lịch thi và deadline của ngày mai, lúc 08:00 hôm trước, tắt được.
- Bấm vào thông báo của một việc thì mở `/?task=<id>`, là bảng chọn Đã xong, nhắc lại sau hoặc để mai. Lịch thi và nhắc tổng hợp không có bảng này. Android và Chrome có thêm hai nút trên thông báo, Đã xong và Hoãn 1 tiếng, service worker (`public/sw.js`) lưu thẳng lên máy chủ mà không mở app.
- Mỗi lời nhắc có một `tag`. Tag đã gửi nằm ở bảng `sent_reminder`, nên máy chủ khởi động lại hay chạy hai bản cùng lúc vẫn không gửi trùng. Gửi lỗi do mạng thì thử lại ở phút sau.
- Đăng ký push gắn với phiên đăng nhập: đăng xuất hoặc đặt lại mật khẩu thì thiết bị đó thôi nhận.
- Máy chủ tắt đúng giờ nhắc thì gửi bù khi chạy lại, chỉ cho khung giờ của hôm nay và việc chưa qua giờ quá 1 tiếng. Thiết bị mất mạng thì nhắc tổng hợp giữ được 4 giờ, báo giờ từng việc giữ tới 1 tiếng sau giờ của việc.
- Trên máy tính, trình duyệt phải còn chạy, kể cả chạy nền không có cửa sổ. Tắt hẳn thì đến lúc mở lại mới nhận. Android nhận được cả khi đã đóng trình duyệt.
- iPhone, iPad cần iOS 16.4 trở lên và phải thêm app vào màn hình chính trước. Cách thêm hiện theo máy đang dùng (`src/components/InstallSteps.tsx`): Chrome Android cài bằng một lần bấm, iPhone theo từng bước, mở trong Zalo hay Messenger thì chỉ cách chuyển sang trình duyệt thật. Lời mời lúc mở app nằm ở `src/lib/install-invite.ts`, app lên store thì đổi `INVITES_INSTALL` thành `false`.
- Lúc dev, khóa VAPID tự tạo ở `.data/vapid.json`. Production thì tạo bằng `npx web-push generate-vapid-keys` và đặt vào `.env`. Đổi khóa thì mỗi thiết bị phải mở lại app một lần.

### Báo hết giờ Pomodoro

- Thiết bị đã bật nhắc thì mỗi lần đồng hồ chạy hay dừng, app gửi thời gian còn lại lên máy chủ (`src/lib/pomodoro-alarm.ts`). Máy chủ giữ mỗi thiết bị một hẹn ở bảng `pomodoro_alarm` và gửi push đúng lúc hết giờ (`server/pomodoro.ts`), không chờ lượt quét đầu phút.
- Máy chủ gửi sau khi hết giờ 3 giây. App đang mở thì tự báo rồi hủy hẹn trong lúc đó, nên không báo hai lần. Tạm dừng, đặt lại, bỏ qua cũng hủy hẹn.
- Máy chủ khởi động lại thì báo bù, trễ quá 10 phút thì thôi.
- Đang mất mạng mà bấm tạm dừng thì máy chủ chưa biết, có mạng lại trước lúc hết giờ mới hủy kịp.

### Lưu thời gian tập trung

- Số phút tập trung (1 đến 180) và nghỉ (1 đến 60) người dùng tự chọn, nhớ trên từng trình duyệt tới khi đăng xuất. Đổi giờ tập trung thì giờ nghỉ về mức gợi ý bằng 1/5. Nghỉ dài gấp ba nghỉ ngắn, tối đa 20 phút trừ khi nghỉ ngắn đã dài hơn.
- Chạy hết giờ là một phiên. Đặt lại hoặc bỏ qua giữa chừng thì chỉ cộng số phút đã chạy (từ một phút trở lên), không tính là phiên.
- Mỗi phiên có id tạo lúc bấm Bắt đầu. App ghi vào `localStorage` trước rồi mới gửi (`src/lib/focus-outbox.ts`), nên mất mạng hoặc đóng app vẫn còn. Bảng `focus_session` có khóa chính theo người dùng và id, nên gửi lại hay mở nhiều tab không lưu trùng.
- Hết giờ lúc app đóng thì phiên được lưu khi mở lại, tính vào ngày nó kết thúc.
- Đăng xuất thì đồng hồ dừng và app gửi nốt các phiên đang chờ. Chưa gửi được thì giữ lại không kèm tên việc, gửi khi chính người đó đăng nhập lại.
- App tải lịch sử 190 ngày, đủ cho thống kê sáu tháng.

### Thử trên điện thoại khi chưa deploy

Trình duyệt chỉ cho dùng push trên https hoặc localhost, nên mở bằng địa chỉ LAN (`http://192.168...`) sẽ không bật được.

**Android, cắm cáp USB:** bật USB debugging trên điện thoại, mở `chrome://inspect/#devices` trên máy tính, chọn Port forwarding, thêm `5173` tới `localhost:5173`. Trên điện thoại mở `http://localhost:5173` bằng Chrome. Bật nhắc xong có thể rút cáp, lời nhắc vẫn tới qua mạng.

**iPhone, hoặc Android không cáp:** cần một địa chỉ https tạm, ví dụ [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), không cần tài khoản. Trong lúc tunnel chạy, ai có địa chỉ đều mở được trang đăng nhập.

1. Tắt `npm run dev`, vì hai máy chủ không dùng chung được thư mục `.data`.
2. Chạy `cloudflared tunnel --url http://localhost:8787` và chép địa chỉ `https://….trycloudflare.com`.
3. Đặt `APP_URL` trong `.env` bằng địa chỉ đó, rồi chạy `npm run build` và `npm start` ở terminal khác.
4. Mở địa chỉ đó trên điện thoại. Trên máy tính cũng phải dùng địa chỉ này cho tới khi trả `APP_URL` về như cũ.

Mỗi lần chạy lại tunnel là một địa chỉ mới, nên phải cài app và bật nhắc lại từ đầu.

## Đổi cấu trúc database

Sửa `server/db/schema.ts`, chạy `npm run db:generate` rồi commit file migration mới. Server tự chạy migration lúc khởi động.

## Chạy production

Cần một Postgres và các biến môi trường trong `.env.example`: `APP_URL`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `VAPID_*`. Nên có thêm `MAIL_SCRIPT_*` hoặc `SMTP_*`, thiếu thì link đặt lại mật khẩu chỉ in ra log máy chủ.

```bash
npm run build
NODE_ENV=production npm start   # phục vụ cả giao diện lẫn API, đổi cổng bằng PORT
```

Giới hạn số lần thử đăng nhập tính theo IP trong header `cf-connecting-ip` (Cloudflare, Render có sẵn). Đặt sau proxy khác thì sửa `ipAddressHeaders` trong `server/auth.ts`, không thì người dùng tự giả được IP, hoặc mọi người bị tính chung một giới hạn.

## Deploy miễn phí để thử

Dành cho 1-3 người thử, 0 USD. App chạy trên [Render](https://render.com), database ở [Aiven](https://aiven.io/free-postgresql-database). `render.yaml` đã khai sẵn cấu hình.

1. **Database:** ở Aiven tạo service PostgreSQL gói Free, chọn vùng gần Singapore nhất nếu được chọn. Chép **Service URI** và **CA certificate**.
2. **Khóa gửi thông báo:** chạy `npx web-push generate-vapid-keys` trên máy.
3. **App:** ở Render chọn New, Blueprint, rồi chọn repo này. Điền `DATABASE_URL` (Service URI), `DATABASE_CA` (cả nội dung CA certificate), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`. `MAIL_SCRIPT_URL` và `MAIL_SCRIPT_KEY` để trống được, điền sau. Các biến còn lại tự có.
4. **Giữ máy chủ thức:** ở [cron-job.org](https://cron-job.org) tạo job mở địa chỉ app mỗi 10 phút. Thiếu bước này thì Render cho máy chủ ngủ sau 15 phút không ai dùng, lời nhắc sẽ trễ hoặc mất.

Cần biết:

- Từ đó, mỗi lần merge vào `main` là Render deploy lại, sau khi CI chạy qua.
- Render cho 750 giờ miễn phí mỗi tháng, đủ một app chạy cả tháng. Thêm app miễn phí thứ hai chạy liên tục là hết giờ và cả hai bị dừng.
- Render có thể khởi động lại máy chủ bất cứ lúc nào. Nhắc việc được gửi bù khi chạy lại.
- Database chỉ có 1 GB, gồm cả file tải lên.
- Gói miễn phí chặn cổng 25, 465, 587 nên không dùng được SMTP của Gmail. Hãy gửi qua Apps Script, xem mục "Quên mật khẩu và gửi email". Chưa cài thì link đặt lại mật khẩu nằm ở tab Logs của Render, phải tự gửi cho người cần.
- Ai có địa chỉ đều đăng ký được.
- Giữ nguyên `BETTER_AUTH_SECRET` và cặp khóa VAPID. Đổi thì mọi người phải đăng nhập lại, hoặc mở lại app để nhận nhắc.

## Backup database

`scripts/backup/backup.yml` chạy ở repo riêng tư `busybamboo-backup`, không chạy ở repo này vì repo công khai thì ai cũng tải được bản backup. Mỗi ngày lúc khoảng 02:17 giờ Việt Nam, nó lấy toàn bộ database gồm cả file, khôi phục thử vào một database trống rồi mới cất. Mỗi bản giữ 14 ngày. Lỗi thì GitHub gửi email.

Cài một lần:

1. Tạo repo **Private** tên `busybamboo-backup`, thêm file `.github/workflows/backup.yml` với nội dung của `scripts/backup/backup.yml`.
2. Ở repo đó mở Settings, Secrets and variables, Actions, thêm hai secret `DATABASE_URL` và `DATABASE_CA`, cùng giá trị như ở Render.
3. Mở tab Actions, chọn Backup database, bấm Run workflow để chạy thử.

Khôi phục: tải file ở trang của lần chạy trong tab Actions, giải nén, rồi chạy vào một database **mới, trống** và đổi `DATABASE_URL` ở Render sang database đó:

```bash
pg_restore --dbname="<DATABASE_URL mới>" --clean --if-exists --no-owner busybamboo.dump
```

- Phiên đăng nhập không nằm trong backup, nên sau khi khôi phục mọi người phải đăng nhập lại và bật lại thông báo.
- Giữ nguyên `BETTER_AUTH_SECRET`, không thì mất kết nối Google Calendar.
- Người vừa xóa tài khoản vẫn còn trong các bản backup cũ tối đa 14 ngày. Khôi phục xong thì xóa lại tài khoản đó.
- GitHub miễn phí cho 500 MB chỗ cất. Bản backup lớn hơn khoảng 35 MB thì giảm `retention-days`.

## Giới hạn hiện tại

- Ba nhãn có sẵn (Học tập, Công việc, Cá nhân) không sửa, xóa được. Mỗi người, mỗi nhóm tự tạo thêm tối đa 50 nhãn.
- Môn học chưa có buổi học bù và lịch học cách tuần. Buổi học không được nhắc.
- Tìm kiếm chạy trên dữ liệu đã tải, việc lặp lại chỉ hiện lần sắp tới.
- Nhắc việc khi đã đóng app cần máy chủ đang chạy và thiết bị có mạng. Máy mất mạng lúc bấm Bắt đầu thì chỉ báo hết giờ Pomodoro khi app đang mở.
- Đồng hồ Pomodoro đang chạy và giao diện sáng/tối lưu trên từng trình duyệt, không đồng bộ giữa các máy. Phiên đã làm thì lưu vào tài khoản.
- Email mới chỉ dùng cho quên mật khẩu. Chưa xác minh email khi đăng ký, và link mời phải tự gửi (Zalo, Messenger, mã QR). Lời mời theo email chỉ dành cho đúng email đó.
- Chưa chuyển được quyền chủ sở hữu nhóm.
