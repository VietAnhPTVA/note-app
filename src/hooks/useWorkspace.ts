import { createContext, use } from 'react'
import type { CurrentUser, Organization } from '../types'

interface Workspace {
  user: CurrentUser
  organizations: Organization[]
  /** Tổ chức đang mở, hoặc null khi ở không gian cá nhân. */
  organization: Organization | null
}

export const WorkspaceContext = createContext<Workspace | null>(null)

export function useWorkspace() {
  const workspace = use(WorkspaceContext)
  if (!workspace) throw new Error('useWorkspace phải nằm trong WorkspaceContext')
  return workspace
}
