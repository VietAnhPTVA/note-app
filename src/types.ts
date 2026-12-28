import type { CourseSession, Exam, SkippedLesson } from '../shared/courses.ts'
import type { Direction, IdeaStatus } from '../shared/ideas.ts'
import type { TaskLead } from '../shared/reminders.ts'
import type { LabelColor, Priority, Repeat, Step } from '../shared/tasks.ts'

/** Ngày theo giờ địa phương, dạng yyyy-MM-dd. */
export type DateKey = string

/** Giờ trong ngày, dạng HH:mm. */
export type TimeKey = string

export interface Label {
  id: string
  name: string
  color: LabelColor
  /** Nhãn chung của tổ chức này, null là nhãn cá nhân hoặc nhãn có sẵn. */
  organizationId: string | null
}

export interface Course {
  id: string
  name: string
  code: string
  teacher: string
  color: LabelColor
  /** Ngày học đầu và cuối, tính cả hai đầu. */
  startDate: DateKey
  endDate: DateKey
  sessions: CourseSession[]
  skipped: SkippedLesson[]
}

/** Một buổi học vào một ngày cụ thể, tính ra từ lịch hằng tuần của môn. */
export interface Lesson {
  id: string
  course: Course
  session: CourseSession
  date: DateKey
  /** Buổi này được nghỉ. */
  skipped: boolean
}

export interface Task {
  id: string
  title: string
  date: DateKey
  time: TimeKey | null
  /** Mức nhắc riêng của việc, null là theo mức chung của mỗi người. */
  leadMinutes: TaskLead | null
  done: boolean
  /** null là việc cá nhân. */
  organizationId: string | null
  /** Id thành viên được giao, chỉ có ở việc của tổ chức. */
  assigneeId: string | null
  priority: Priority
  /** Id của nhãn. */
  label: string | null
  /** Môn học của deadline hoặc kỳ thi, chỉ có ở việc cá nhân. */
  courseId: string | null
  /** Có giá trị thì việc này là một kỳ thi. */
  exam: Exam | null
  note: string
  steps: Step[]
  /** Có giá trị mà không có `seriesId` thì đây là cả chuỗi lặp lại, không phải một việc cụ thể. */
  repeat: Repeat | null
  /** Ngày cuối còn lặp, null là lặp mãi. */
  repeatUntil: DateKey | null
  /** Chuỗi mà lần lặp này thuộc về. */
  seriesId: string | null
  /** Ngày gốc của lần lặp, giữ nguyên khi dời sang ngày khác. */
  seriesDate: DateKey | null
  /** Lần lặp đã bị xóa riêng. */
  cancelled: boolean
  /** Số lần dời sang ngày muộn hơn, do máy chủ đếm. */
  postponedCount: number
  /** Lần lặp được tính ra từ chuỗi, chưa có trên máy chủ. */
  virtual?: true
  /** Ngày của lần kế tiếp trong chuỗi, kể cả lần đã bị xóa riêng. Chỉ có ở lần `virtual`. */
  nextDate?: DateKey
}

export type TaskInput = Pick<
  Task,
  | 'title'
  | 'date'
  | 'time'
  | 'leadMinutes'
  | 'assigneeId'
  | 'priority'
  | 'label'
  | 'courseId'
  | 'exam'
  | 'note'
  | 'steps'
  | 'repeat'
>

/** Nội dung điền sẵn khi tạo việc từ nơi khác. */
export type TaskDraft = Partial<Pick<TaskInput, 'title' | 'note' | 'courseId' | 'exam'>>

export interface Idea {
  id: string
  title: string
  note: string
  directions: Direction[]
  status: IdeaStatus
  /** Lúc ghi, dạng ISO. */
  createdAt: string
}

/** Phạm vi khi sửa, xóa việc lặp lại. */
export type RepeatScope = 'one' | 'following'

export type Role = 'owner' | 'admin' | 'member'

export interface Member {
  id: string
  userId: string
  name: string
  email: string
  role: Role
}

export interface Invitation {
  id: string
  email: string
  role: Role
}

export interface InviteLink {
  token: string
  expiresAt: string
}

export interface Organization {
  id: string
  name: string
  /** Vai trò của chính người đang đăng nhập. */
  role: Role
  members: Member[]
  /** Lời mời đang chờ, chỉ người quản lý nhận được. */
  invitations: Invitation[]
  /** Link mời chung đang bật, chỉ người quản lý nhận được. */
  inviteLink: InviteLink | null
}

export interface CurrentUser {
  id: string
  name: string
  email: string
}

export interface ReminderSlot {
  id: string
  time: TimeKey
  /** Thứ trong tuần theo Date.getDay(): 0 là Chủ nhật, 6 là Thứ bảy. */
  days: number[]
  enabled: boolean
}

/** Lời nhắc được hẹn lại. Chỉ còn hiệu lực khi việc vẫn giữ `date` và `time` như lúc hoãn. */
export interface Snooze {
  /** Id của việc. */
  id: string
  date: DateKey
  time: TimeKey
  /** ISO từ API, Date khi máy chủ đọc thẳng từ database. */
  remindAt: string | Date
}

export type View =
  | 'day'
  | 'review'
  | 'week'
  | 'month'
  | 'year'
  | 'stats'
  | 'focus'
  | 'search'
  | 'reminders'
  | 'labels'
  | 'ideas'
  | 'study'
  | 'vault'
  | 'files'
  | 'members'
  | 'google'
  | 'account'
  | 'admin'

/** Khóa của kho riêng, đã bọc bằng mật khẩu chính và bằng mã khôi phục. */
export interface VaultKeys {
  passwordKey: string
  recoveryKey: string
}

export interface LoginData {
  kind: 'login'
  name: string
  username: string
  password: string
  url: string
  note: string
}

export interface DocumentData {
  kind: 'document'
  name: string
  size: number
  /** Tài liệu tải lên trước khi có ảnh thu nhỏ thì không có trường này. */
  hasThumbnail?: boolean
}

export type VaultLogin = LoginData & { id: string }
export type VaultDocument = DocumentData & { id: string }

export interface OrganizationFile {
  id: string
  organizationId: string
  uploaderId: string | null
  uploaderName: string | null
  name: string
  size: number
  hasThumbnail: boolean
  createdAt: string
}
