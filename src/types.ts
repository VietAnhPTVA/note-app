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

export type View = 'day' | 'month' | 'year' | 'reminders' | 'vault' | 'files' | 'members'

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
  createdAt: string
}
