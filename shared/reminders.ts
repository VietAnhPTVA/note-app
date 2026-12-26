/** Số phút báo trước giờ của việc, 0 là báo đúng giờ. */
export const LEAD_MINUTES = [0, 10, 30, 60] as const
export type LeadMinutes = (typeof LEAD_MINUTES)[number]

/** Cách nhắc của mỗi người, ngoài các khung giờ tự đặt. */
export interface ReminderPreferences {
  /** null là không báo theo giờ của từng việc. */
  leadMinutes: LeadMinutes | null
  /** Báo trước một ngày cho lịch thi và deadline. */
  dayBefore: boolean
}

export const DEFAULT_PREFERENCES: ReminderPreferences = { leadMinutes: 10, dayBefore: true }

/** Từ giờ này tới hết ngày, trang Ngày mời dọn các việc chưa xong. */
export const REVIEW_TIME = '21:00'

/** Giờ báo cho lịch thi và deadline của ngày mai. */
export const DAY_BEFORE_TIME = '08:00'
