/** Trang thống kê tính ngày theo giờ Việt Nam, vì máy chủ chạy theo giờ UTC. */
export const STATS_TIME_ZONE = 'Asia/Ho_Chi_Minh'
export const STATS_DAYS = 14

export interface DayCount {
  date: string
  /** Số người mở app trong ngày. */
  opened: number
  /** Số tài khoản tạo trong ngày. */
  registered: number
}

export interface Retention {
  /** Số ngày sau khi đăng ký. */
  after: number
  /** Số người đăng ký đã đủ chừng này ngày. */
  total: number
  /** Trong số đó, bao nhiêu người có mở app từ ngày này trở đi. */
  returned: number
}

/** Chỉ có con số tổng, không có tên, email hay nội dung của ai. Không tính tài khoản admin. */
export interface AdminStats {
  accounts: number
  registeredThisWeek: number
  openedToday: number
  openedThisWeek: number
  /** Số người từng mở app kể từ `since`. */
  opened: number
  /** Trong số đó, bao nhiêu người từng mở từ màn hình chính. */
  installed: number
  notified: number
  retention: Retention[]
  days: DayCount[]
  /** Ngày bắt đầu ghi lượt mở app, null là chưa có lượt nào. */
  since: string | null
}
