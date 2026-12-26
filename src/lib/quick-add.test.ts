import { describe, expect, it } from 'vitest'
import { parseQuickTask } from './quick-add'

// Thứ bảy, 26/12/2026, 10 giờ sáng.
const now = new Date(2026, 11, 26, 10, 0)

/** [câu gõ vào, tên việc, ngày, giờ, lặp lại] */
type Case = [string, string, (string | null)?, (string | null)?, string?]

const SENTENCES: Case[] = [
  ['mai 3h chiều nộp báo cáo', 'Nộp báo cáo', '2026-12-27', '15:00'],
  ['Nộp báo cáo 3h chiều mai', 'Nộp báo cáo', '2026-12-27', '15:00'],
  ['8h30 sáng mai họp với khách', 'Họp với khách', '2026-12-27', '08:30'],
  ['sáng mai đi khám răng', 'Đi khám răng', '2026-12-27', '08:00'],
  ['tối nay gọi cho mẹ', 'Gọi cho mẹ', '2026-12-26', '20:00'],
  ['gọi cho mẹ lúc 8h tối', 'Gọi cho mẹ', null, '20:00'],
  ['chiều thứ 6 đón con lúc 4h30', 'Đón con', '2027-01-01', '16:30'],
  ['thứ 2 nộp tiền nhà', 'Nộp tiền nhà', '2026-12-28'],
  ['thứ hai tuần sau phỏng vấn 9h', 'Phỏng vấn', '2026-12-28', '09:00'],
  ['thứ 4 tuần tới gặp chị Hoa', 'Gặp chị Hoa', '2026-12-30'],
  ['T7 đi siêu thị', 'Đi siêu thị', '2026-12-26'],
  ['chủ nhật này về quê', 'Về quê', '2026-12-27'],
  ['CN 7h sáng chạy bộ', 'Chạy bộ', '2026-12-27', '07:00'],
  ['ngày kia lấy đồ giặt', 'Lấy đồ giặt', '2026-12-28'],
  ['ngày mốt trả sách thư viện', 'Trả sách thư viện', '2026-12-28'],
  ['3 ngày nữa gia hạn hosting', 'Gia hạn hosting', '2026-12-29'],
  ['hai tuần nữa khám lại', 'Khám lại', '2027-01-09'],
  ['30 phút nữa tắt bếp', 'Tắt bếp', '2026-12-26', '10:30'],
  ['10p nữa tắt bếp', 'Tắt bếp', '2026-12-26', '10:10'],
  ['tắt bếp sau 10ph nữa', 'Tắt bếp', '2026-12-26', '10:10'],
  ['2 tiếng nữa gọi lại cho khách', 'Gọi lại cho khách', '2026-12-26', '12:00'],
  ['ngày 5/1 đóng học phí', 'Đóng học phí', '2027-01-05'],
  ['đóng tiền điện trước ngày 10', 'Đóng tiền điện', '2027-01-10'],
  ['15/01/2027 hết hạn hợp đồng', 'Hết hạn hợp đồng', '2027-01-15'],
  ['ngày 20 tháng 2 sinh nhật Lan', 'Sinh nhật Lan', '2027-02-20'],
  ['ngày 30 tổng kết năm', 'Tổng kết năm', '2026-12-30'],
  ['cuối tuần dọn nhà', 'Dọn nhà', '2026-12-26'],
  ['cuối tháng chốt sổ chi tiêu', 'Chốt sổ chi tiêu', '2026-12-31'],
  ['tuần sau làm lại CV', 'Làm lại CV', '2026-12-28'],
  ['mỗi ngày 6h sáng tập thể dục', 'Tập thể dục', null, '06:00', 'daily'],
  ['mỗi tối đọc sách', 'Đọc sách', null, '20:00', 'daily'],
  ['hằng ngày uống thuốc lúc 21h', 'Uống thuốc', null, '21:00', 'daily'],
  ['tối nào cũng học tiếng Nhật 9h', 'Học tiếng Nhật', null, '21:00', 'daily'],
  ['mỗi thứ 3 đổ rác', 'Đổ rác', '2026-12-29', null, 'weekly'],
  ['họp team 9h sáng thứ 2 hàng tuần', 'Họp team', '2026-12-28', '09:00', 'weekly'],
  ['ngày 5 hằng tháng đóng tiền phòng', 'Đóng tiền phòng', '2027-01-05', null, 'monthly'],
  ['nhắc mình mai 7h mang ô', 'Mang ô', '2026-12-27', '07:00'],
  ['họp lúc 15:00', 'Họp', null, '15:00'],
  ['2h chiều nay gửi file cho sếp', 'Gửi file cho sếp', '2026-12-26', '14:00'],
  ['12h trưa mai ăn với Minh', 'Ăn với Minh', '2026-12-27', '12:00'],
  ['3h rưỡi chiều lấy bánh', 'Lấy bánh', null, '15:30'],
  ['4 giờ kém 15 đón em', 'Đón em', null, '15:45'],
  ['8 giờ 15 phút tối mai xem bóng đá', 'Xem bóng đá', '2026-12-27', '20:15'],
  ['14h10p làm báo cáo', 'Làm báo cáo', null, '14:10'],
  ['làm báo cáo 14h10p', 'Làm báo cáo', null, '14:10'],
  ['14h10ph làm báo cáo', 'Làm báo cáo', null, '14:10'],
  ['14h10phút làm báo cáo', 'Làm báo cáo', null, '14:10'],
  ['14h5p làm báo cáo', 'Làm báo cáo', null, '14:05'],
  ['14 giờ 10p làm báo cáo', 'Làm báo cáo', null, '14:10'],
  ['14h10p lam bao cao', 'Lam bao cao', null, '14:10'],
  ['3h kém 10p chiều họp', 'Họp', null, '14:50'],
  ['14h10p-15h30p họp nhóm', '14h10p-15h30p họp nhóm', null, '14:10'],
  ['14h10 phỏng vấn', 'Phỏng vấn', null, '14:10'],
  ['14h10 photo tài liệu', 'Photo tài liệu', null, '14:10'],
  ['mai từ 8h đến 10h học nhóm', 'Từ 8h đến 10h học nhóm', '2026-12-27', '08:00'],
  ['chiều mai 2-4h phỏng vấn', '2-4h phỏng vấn', '2026-12-27', '14:00'],
  ['mai 3h chieu nop bao cao', 'Nop bao cao', '2026-12-27', '15:00'],
  ['8h toi nay hoc tieng anh', 'Hoc tieng anh', '2026-12-26', '20:00'],
  ['thu 6 di an cuoi', 'Di an cuoi', '2027-01-01'],
  ['Mai đi ngân hàng', 'Đi ngân hàng', '2026-12-27'],
  ['tối mai gặp Mai ở quán cà phê', 'Gặp Mai ở quán cà phê', '2026-12-27', '20:00'],
  ['deploy bản mới 10h tối thứ 5', 'Deploy bản mới', '2026-12-31', '22:00'],
  ['7g sáng đi bơi', 'Đi bơi', '2026-12-27', '07:00'],
  ['ba giờ chiều đi khám', 'Đi khám', null, '15:00'],
  ['mười một giờ trưa mai ăn cưới', 'Ăn cưới', '2026-12-27', '11:00'],
  ['bay gio toi nay xem phim', 'Xem phim', '2026-12-26', '19:00'],
  ['nộp bài trước 24h', 'Nộp bài', '2026-12-27', '00:00'],
  ['sáng nay gọi cho Lan', 'Gọi cho Lan', '2026-12-26'],
  ['thứ 2, 4, 6 tập gym 18h', 'Tập gym', '2026-12-28', '18:00', 'weekly:1,3,5'],
  ['Đi gym thứ 2, 4, 6', 'Đi gym', '2026-12-28', null, 'weekly:1,3,5'],
  ['thu 2 4 6 tap gym 18h', 'Tap gym', '2026-12-28', '18:00', 'weekly:1,3,5'],
  ['T3, T5 và CN học tiếng Nhật 8h tối', 'Học tiếng Nhật', '2026-12-27', '20:00', 'weekly:2,4,0'],
  ['thứ hai, tư, sáu chạy bộ 6h sáng', 'Chạy bộ', '2026-12-28', '06:00', 'weekly:1,3,5'],
  ['mỗi thứ 3 và thứ 5 học tiếng Anh', 'Học tiếng Anh', '2026-12-29', null, 'weekly:2,4'],
  ['họp thứ 2, 4 9h sáng hằng tuần', 'Họp', '2026-12-28', '09:00', 'weekly:1,3'],
  ['8h T2 đến T6 hằng tuần đi làm', 'Đi làm', '2026-12-28', '08:00', 'weekly:1,2,3,4,5'],
  ['thứ 5, 6, 7 uống thuốc 8h', 'Uống thuốc', '2026-12-31', '08:00', 'weekly:4,5,6'],
  ['thứ 5, 6, 7 uống thuốc 20h', 'Uống thuốc', '2026-12-26', '20:00', 'weekly:4,5,6'],
  ['thứ 2, 4, 6 học tiếng Anh', 'Học tiếng Anh', '2026-12-28', null, 'weekly:1,3,5'],
  ['thứ 3, 5, 7 gặp khách 9h', 'Gặp khách', '2026-12-29', '09:00', 'weekly:2,4,6'],
  ['thứ 2 4h chiều họp', 'Họp', '2026-12-28', '16:00'],
  // Hai thứ hay một khoảng có thể chỉ là một lần, nên chọn ngày gần nhất và giữ nguyên câu.
  ['thứ 7, chủ nhật về quê', 'Thứ 7, chủ nhật về quê', '2026-12-26'],
  ['thứ 3 đến thứ 5 đi công tác', 'Thứ 3 đến thứ 5 đi công tác', '2026-12-29'],
  ['thứ 3, 5, 7 tuần sau học bù', 'Thứ 3, 5, 7 tuần sau học bù', '2026-12-29'],
  ['thứ hai, ba mẹ về', 'Ba mẹ về', '2026-12-28'],
  ['thứ 2, 4 tháng 1 họp phụ huynh', 'Thứ 2, họp phụ huynh', '2027-01-04'],
  ['7h họp nhanh', 'Họp nhanh', '2026-12-27', '07:00'],
]

/** Có chữ giống ngày giờ nhưng không phải, nên phải để nguyên câu. */
const PLAIN = [
  'Nộp báo cáo',
  'Gọi cho Mai',
  'Mai Anh gửi lại file',
  'Mua đồ ăn sáng',
  'Săn khuyến mãi',
  'Mua cây mai',
  'Uống 1/2 viên thuốc',
  'Hỗ trợ khách 24/7',
  'Đọc lần thứ 2',
  'Học trong 2h',
  'Mua 3 cái ly',
  'Tôi sang nhà Nam',
  'Mùng 5 tháng 1 đi chùa',
  'Giỗ ông ngày 10 tháng 3 âm',
  'Mua vé cho hai, ba người',
  'Mai sau đi du học',
  'Đọc 24h trong đời một người',
  'Mua 20g men nở',
  'Ngủ đủ tám giờ',
  'Học trong ba giờ chiều',
]

describe('ghi nhanh một câu', () => {
  it.each(SENTENCES)('%s', (text, title, date = null, time = null, repeat = undefined) => {
    expect(parseQuickTask(text, now)).toEqual({ title, date, time, repeat: repeat ?? null })
  })

  it.each(PLAIN)('để nguyên: %s', (text) => {
    expect(parseQuickTask(text, now)).toBeNull()
  })
})
