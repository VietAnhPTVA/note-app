import type { Step } from './tasks.ts'

export const IDEA_STATUSES = ['new', 'doing', 'done'] as const

export type IdeaStatus = (typeof IDEA_STATUSES)[number]

/** Một hướng triển khai của ý tưởng. */
export interface Direction extends Step {
  /** Việc đã tạo ra từ hướng này. Việc có thể đã bị xóa. */
  taskId?: string
}
