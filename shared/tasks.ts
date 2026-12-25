/** Giá trị cho phép của các trường chọn, dùng chung cho giao diện và API. */
export const PRIORITIES = ['high', 'normal', 'low'] as const
export const LABELS = ['study', 'work', 'personal'] as const
export const REPEATS = ['daily', 'weekly', 'monthly'] as const

export type Priority = (typeof PRIORITIES)[number]
export type Label = (typeof LABELS)[number]
export type Repeat = (typeof REPEATS)[number]

/** Một mục trong checklist con. */
export interface Step {
  id: string
  title: string
  done: boolean
}

export const MAX_STEPS = 50
export const MAX_NOTE_LENGTH = 5000
