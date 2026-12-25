/** Một buổi học lặp lại hằng tuần của môn. */
export interface CourseSession {
  id: string
  /** Thứ trong tuần theo Date.getDay(): 0 là Chủ nhật, 6 là Thứ bảy. */
  day: number
  start: string
  end: string
  room: string
}

/** Một buổi được nghỉ, các tuần khác vẫn học. */
export interface SkippedLesson {
  sessionId: string
  date: string
}

/** Phần riêng của một việc là kỳ thi. Tên, ngày, giờ dùng chung với việc. */
export interface Exam {
  /** Thời gian làm bài, tính bằng phút. */
  duration: number | null
  room: string
  /** Số báo danh. */
  seat: string
}

export const MAX_COURSES = 100
export const MAX_SESSIONS = 14
export const MAX_SKIPPED = 200
export const MAX_COURSE_NAME_LENGTH = 100
/** Độ dài của các ô ngắn: mã môn, giảng viên, phòng, số báo danh. */
export const MAX_SHORT_LENGTH = 60
export const MAX_EXAM_MINUTES = 600
