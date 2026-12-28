import { createContext, use } from 'react'
import type { ReminderPreferences } from '../../shared/reminders'
import type { Course, CurrentUser, Label, Organization, Snooze } from '../types'

interface Workspace {
  user: CurrentUser
  organizations: Organization[]
  /** Tổ chức đang mở, hoặc null khi ở không gian cá nhân. */
  organization: Organization | null
  /** Nhãn có sẵn và nhãn của mọi không gian. */
  labels: Label[]
  /** Môn học của mình, dùng ở không gian cá nhân. */
  courses: Course[]
  /** Lời nhắc hẹn lại chưa tới giờ. */
  snoozes: Snooze[]
  /** Mức nhắc chung, cho việc không có mức riêng. */
  leadMinutes: ReminderPreferences['leadMinutes']
}

export const WorkspaceContext = createContext<Workspace | null>(null)

export function useWorkspace() {
  const workspace = use(WorkspaceContext)
  if (!workspace) throw new Error('useWorkspace phải nằm trong WorkspaceContext')
  return workspace
}
