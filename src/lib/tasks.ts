import { PRIORITIES, type Label, type Priority, type Repeat } from '../../shared/tasks'
import type { DateKey, Organization, Task } from '../types'
import { shiftDays } from './date'

export const LABEL_NAMES: Record<Label, string> = {
  study: 'Học tập',
  work: 'Công việc',
  personal: 'Cá nhân',
}

export const PRIORITY_NAMES: Record<Priority, string> = {
  high: 'Ưu tiên cao',
  normal: 'Ưu tiên vừa',
  low: 'Ưu tiên thấp',
}

export const REPEAT_NAMES: Record<Repeat, string> = {
  daily: 'Hằng ngày',
  weekly: 'Hằng tuần',
  monthly: 'Hằng tháng',
}

/** Giá trị của các trường không bắt buộc ở một việc mới. */
export const EMPTY_TASK = {
  done: false,
  organizationId: null,
  assigneeId: null,
  priority: 'normal',
  label: null,
  note: '',
  steps: [],
  repeat: null,
  repeatUntil: null,
  seriesId: null,
  seriesDate: null,
  cancelled: false,
} satisfies Partial<Task>

/** Việc chưa xong lên trước, rồi theo giờ, rồi theo ưu tiên. Việc không đặt giờ nằm sau. */
export function sortTasks(tasks: Task[]) {
  return tasks.toSorted(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.time ?? '99').localeCompare(b.time ?? '99') ||
      PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
  )
}

/** Các giờ của trục giờ: 6 đến 22, tự nới ra khi có việc hoặc giờ hiện tại nằm ngoài. */
export function getHours(tasks: Task[], now: Date | null) {
  const used = tasks.flatMap((task) => (task.time ? Number(task.time.slice(0, 2)) : []))
  if (now) used.push(now.getHours())
  const first = Math.min(6, ...used)
  return Array.from({ length: Math.max(22, ...used) - first + 1 }, (_, index) => first + index)
}

export function groupByDate(tasks: Task[]) {
  return Map.groupBy(tasks, (task) => task.date)
}

/** Còn phải làm. Lần lặp đã qua mà không tick thì coi như bỏ lỡ, không tính là còn nợ. */
export const isPending = (task: Task, today: DateKey) =>
  !task.done && !(task.virtual && task.date < today)

/**
 * Việc quá hạn. Việc lặp lại chỉ tính lần gần nhất, và chỉ khi hôm nay không có lần mới,
 * để việc hằng ngày bỏ lỡ một tuần không thành bảy dòng quá hạn.
 */
export function getOverdue(tasks: Task[], today: DateKey) {
  const lastDates = new Map<string, DateKey>()
  for (const { seriesId, seriesDate } of tasks) {
    if (!seriesId || !seriesDate || seriesDate > today) continue
    if (seriesDate > (lastDates.get(seriesId) ?? '')) lastDates.set(seriesId, seriesDate)
  }
  // Chuỗi đã dừng thì không nhắc lại lần cuối bị bỏ lỡ.
  const isMissed = (task: Task) =>
    task.date === lastDates.get(task.seriesId ?? '') &&
    (task.repeatUntil === null || task.repeatUntil >= today)

  return tasks
    .filter((task) => !task.done && task.date < today && (!task.virtual || isMissed(task)))
    .toSorted((a, b) => a.date.localeCompare(b.date))
}

/** Việc chưa xong trong `days` ngày sau hôm nay, theo ngày rồi theo giờ. */
export function getUpcoming(tasks: Task[], today: DateKey, days = 7) {
  const last = shiftDays(today, days)
  const upcoming = tasks.filter((task) => !task.done && task.date > today && task.date <= last)
  return sortTasks(upcoming).toSorted((a, b) => a.date.localeCompare(b.date))
}

/** Việc của một người: việc cá nhân và việc các tổ chức giao cho họ. */
export function getOwnTasks(tasks: Task[], organizations: Organization[], userId: string) {
  const memberIds = new Set(
    organizations.flatMap((organization) =>
      organization.members.filter((member) => member.userId === userId).map((member) => member.id),
    ),
  )
  return tasks.filter(
    (task) => !task.organizationId || (task.assigneeId && memberIds.has(task.assigneeId)),
  )
}

export interface TaskFilter {
  text: string
  label: Label | ''
  priority: Priority | ''
  status: 'open' | 'done' | ''
}

/** Bỏ dấu để gõ "nop bao cao" vẫn ra "Nộp báo cáo". */
const simplify = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

/** Kết quả tìm kiếm: từ hôm nay trở đi trước, rồi lùi dần về quá khứ. */
export function searchTasks(tasks: Task[], filter: TaskFilter, today: DateKey) {
  const words = simplify(filter.text).split(/\s+/).filter(Boolean)
  const matches = tasks.filter((task) => {
    if (filter.label && task.label !== filter.label) return false
    if (filter.priority && task.priority !== filter.priority) return false
    if (filter.status && task.done !== (filter.status === 'done')) return false
    const text = simplify([task.title, task.note, ...task.steps.map((step) => step.title)].join(' '))
    return words.every((word) => text.includes(word))
  })

  const sorted = sortTasks(matches)
  const later = sorted
    .filter((task) => task.date >= today)
    .toSorted((a, b) => a.date.localeCompare(b.date))
  const earlier = sorted
    .filter((task) => task.date < today && !task.virtual)
    .toSorted((a, b) => b.date.localeCompare(a.date))

  // Mỗi chuỗi lặp lại chỉ hiện lần sắp tới, không thì một việc hằng ngày chiếm hết kết quả.
  const seen = new Set<string | null>()
  const next = later.filter((task) => {
    if (!task.virtual) return true
    if (seen.has(task.seriesId)) return false
    seen.add(task.seriesId)
    return true
  })
  return [...next, ...earlier]
}
