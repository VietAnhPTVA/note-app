export const PHASES = ['focus', 'short', 'long'] as const
export type Phase = (typeof PHASES)[number]

export const PHASE_NAMES: Record<Phase, string> = {
  focus: 'Tập trung',
  short: 'Nghỉ ngắn',
  long: 'Nghỉ dài',
}

/** App và máy chủ báo cùng một tag, nên cả hai cùng báo thì trình duyệt vẫn chỉ giữ một. Service worker cũng dùng tag này. */
export const POMODORO_TAG = 'note-pomodoro'

/** Chặng dài nhất mà máy chủ nhận hẹn giờ. */
export const MAX_PHASE_MS = 3 * 60 * 60_000

export const getPhaseNotice = (phase: Phase) => ({
  title: PHASE_NAMES[phase],
  body: phase === 'focus' ? 'Hết phiên tập trung. Nghỉ một chút nhé.' : 'Hết giờ nghỉ. Làm tiếp nhé.',
  tag: POMODORO_TAG,
})

/** Thời gian tập trung đã làm, dù chạy hết phiên hay bỏ dở. */
export interface FocusSession {
  /** Do app tạo lúc bấm Bắt đầu, nên gửi lại nhiều lần vẫn chỉ lưu một. */
  id: string
  taskId: string | null
  /** Tên việc lúc đó, để việc bị xóa thì thống kê vẫn đọc được. */
  title: string | null
  /** Ngày theo giờ của người dùng lúc kết thúc. */
  date: string
  endedAt: string
  minutes: number
  /** Chạy hết giờ. Bỏ dở thì chỉ cộng số phút, không tính là phiên. */
  completed: boolean
}

export const MAX_SESSION_MINUTES = MAX_PHASE_MS / 60_000
/** Đủ cho thống kê sáu tháng gần nhất. */
export const SESSION_HISTORY_DAYS = 190
export const MAX_SESSION_BATCH = 50
