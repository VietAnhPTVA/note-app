/** Ngày theo giờ địa phương, dạng yyyy-MM-dd. */
export type DateKey = string

/** Giờ trong ngày, dạng HH:mm. */
export type TimeKey = string

export interface Task {
  id: string
  title: string
  date: DateKey
  time: TimeKey | null
  done: boolean
  /** null là việc cá nhân. */
  organizationId: string | null
  /** Id thành viên được giao, chỉ có ở việc của tổ chức. */
  assigneeId: string | null
}

export type TaskInput = Pick<Task, 'title' | 'date' | 'time' | 'assigneeId'>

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

export interface Organization {
  id: string
  name: string
  /** Vai trò của chính người đang đăng nhập. */
  role: Role
  members: Member[]
  /** Lời mời đang chờ, chỉ người quản lý nhận được. */
  invitations: Invitation[]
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

export type View = 'day' | 'month' | 'year' | 'reminders' | 'members'
