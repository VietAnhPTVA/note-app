/** Số phút báo trước giờ của việc, 0 là báo đúng giờ. */
export const LEAD_MINUTES = [0, 10, 30, 60] as const
export type LeadMinutes = (typeof LEAD_MINUTES)[number]

/** Mức gợi ý sẵn cho riêng một việc, ngoài ra người dùng tự nhập được. */
export const TASK_LEAD_MINUTES: readonly number[] = [...LEAD_MINUTES, 1440]
/** Tự nhập thì báo trước tối đa 30 ngày. */
export const MAX_LEAD_MINUTES = 30 * 1440
/** Việc này không nhắc, dù mức chung có bật. */
export const NO_LEAD = -1

/** Cách nhắc của mỗi người, ngoài các khung giờ tự đặt. */
export interface ReminderPreferences {
  /** null là không báo theo giờ của từng việc. */
  leadMinutes: LeadMinutes | null
  /** Báo trước một ngày cho lịch thi và deadline. */
  dayBefore: boolean
  /** Giờ mời dọn dẹp công việc cuối ngày, dạng HH:mm. null là tắt. */
  reviewTime: string | null
}

export const DEFAULT_REVIEW_TIME = '21:00'

export const DEFAULT_PREFERENCES: ReminderPreferences = {
  leadMinutes: 10,
  dayBefore: true,
  reviewTime: DEFAULT_REVIEW_TIME,
}

/** Các mức hoãn lời nhắc bấm một lần là xong, tính bằng phút. */
export const SNOOZE_MINUTES = [10, 30, 60] as const

/** Giờ báo cho lịch thi và deadline của ngày mai. */
export const DAY_BEFORE_TIME = '08:00'
