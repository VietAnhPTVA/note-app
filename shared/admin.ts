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

/** Con số tổng, không có thông tin của từng người. Không tính tài khoản admin. */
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

export const USERS_PER_PAGE = 10

/** Một dòng trong danh sách người dùng. Không có việc, ghi chú hay nội dung nào khác. */
export interface AdminUser {
  id: string
  name: string
  email: string
  registeredOn: string
  /** Null là chưa mở app lần nào kể từ khi bắt đầu ghi. */
  lastOpenedOn: string | null
}

export interface AdminUserPage {
  users: AdminUser[]
  /** Số người khớp từ khóa, trên mọi trang. */
  total: number
}
