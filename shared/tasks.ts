/** Giá trị cho phép của các trường chọn, dùng chung cho giao diện và API. */
export const PRIORITIES = ['high', 'normal', 'low'] as const
/** Nhãn có sẵn, dùng được ở mọi không gian. Nhãn tự tạo nằm trong bảng `task_label`. */
export const DEFAULT_LABEL_IDS = ['study', 'work', 'personal'] as const
export const LABEL_COLORS = [
  'blue',
  'indigo',
  'violet',
  'pink',
  'red',
  'orange',
  'yellow',
  'lime',
  'teal',
  'sky',
  'navy',
  'purple',
  'plum',
  'coral',
  'brown',
  'gray',
  'green',
  'petrol',
] as const
export const REPEATS = ['daily', 'weekly', 'monthly'] as const

export type Priority = (typeof PRIORITIES)[number]
export type LabelColor = (typeof LABEL_COLORS)[number]
/** `weekly:1,3,5` là lặp vào nhiều thứ trong tuần, số theo Date.getDay(), thứ hai đứng đầu. */
export type Repeat = (typeof REPEATS)[number] | `weekly:${string}`

/** Các thứ mà chuỗi lặp vào, null là không phải kiểu nhiều thứ. */
export const getRepeatDays = (repeat: Repeat) =>
  repeat.startsWith('weekly:') ? repeat.slice('weekly:'.length).split(',').map(Number) : null

export function toWeeklyRepeat(days: number[]): Repeat {
  const sorted = [...new Set(days)].toSorted((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
  if (sorted.length === 7) return 'daily'
  return sorted.length > 1 ? `weekly:${sorted.join(',')}` : 'weekly'
}

/** Dạng gọn để lưu: một thứ là `weekly`, đủ bảy thứ là `daily`. */
export const toStoredRepeat = (repeat: Repeat) => {
  const days = getRepeatDays(repeat)
  return days ? toWeeklyRepeat(days) : repeat
}

export const isRepeat = (value: string): value is Repeat =>
  (REPEATS as readonly string[]).includes(value) ||
  (/^weekly:[0-6](,[0-6])+$/.test(value) &&
    toWeeklyRepeat(getRepeatDays(value as Repeat) ?? []) === value)

/** Một mục trong checklist con. */
export interface Step {
  id: string
  title: string
  done: boolean
}

export const MAX_STEPS = 50
export const MAX_NOTE_LENGTH = 5000
export const MAX_LABEL_NAME_LENGTH = 30
/** Số nhãn tự tạo tối đa của mỗi người, mỗi tổ chức. */
export const MAX_LABELS = 50
