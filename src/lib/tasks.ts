import type { Exam } from '../../shared/courses.ts'
import { getRepeatDays, PRIORITIES, type Priority, type Repeat } from '../../shared/tasks.ts'
import type { Course, DateKey, Organization, Task, TimeKey } from '../types.ts'
import { shiftDays, weekdayShort } from './date.ts'
import { createTextFilter } from './text.ts'

export const PRIORITY_NAMES: Record<Priority, string> = {
  high: 'Ưu tiên cao',
  normal: 'Ưu tiên vừa',
  low: 'Ưu tiên thấp',
}

const REPEAT_NAMES: Record<string, string> = {
  daily: 'Hằng ngày',
  weekly: 'Hằng tuần',
  monthly: 'Hằng tháng',
}

/** "Hằng ngày", hoặc "T2, T4, T6 hằng tuần". */
export const getRepeatName = (repeat: Repeat) => {
  const days = getRepeatDays(repeat)
  return days ? `${days.map(weekdayShort).join(', ')} hằng tuần` : REPEAT_NAMES[repeat]
}

/** Giá trị của các trường không bắt buộc ở một việc mới. */
export const EMPTY_TASK = {
  leadMinutes: null,
  done: false,
  organizationId: null,
  assigneeId: null,
  priority: 'normal',
  label: null,
  courseId: null,
  exam: null,
  note: '',
  steps: [],
  repeat: null,
  repeatUntil: null,
  seriesId: null,
  seriesDate: null,
  cancelled: false,
  postponedCount: 0,
} satisfies Partial<Task>

export const EMPTY_EXAM: Exam = { duration: null, room: '', seat: '' }

/** Việc chưa xong lên trước, rồi theo giờ, rồi theo ưu tiên. Việc không đặt giờ nằm sau. */
export function sortTasks(tasks: Task[]) {
  return tasks.toSorted(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.time ?? '99').localeCompare(b.time ?? '99') ||
      PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
  )
}

/** Việc bấm Làm ngay được. Kỳ thi là sự kiện nên không tính. */
export const canStart = (task: Task, today: DateKey) =>
  task.date === today && !task.done && !task.exam

/**
 * Việc nên làm tiếp trong một ngày. `time` là giờ hiện tại nếu đó là hôm nay: việc có giờ sắp tới
 * trước, rồi việc không đặt giờ, sau cùng mới tới việc đã qua giờ.
 */
export function getNextTask(dayTasks: Task[], time: TimeKey | null) {
  const open = sortTasks(dayTasks.filter((task) => !task.done))
  if (time === null) return open[0]
  return (
    open.find((task) => task.time && task.time >= time) ?? open.find((task) => !task.time) ?? open[0]
  )
}

export const toHour = (time: TimeKey) => Number(time.slice(0, 2))

/** Các giờ của trục giờ: 6 đến 22, tự nới ra khi có việc, buổi học hoặc giờ hiện tại nằm ngoài. */
export function getHours(tasks: Task[], lessonHours: number[], now: Date | null) {
  const used = [...tasks.flatMap((task) => (task.time ? toHour(task.time) : [])), ...lessonHours]
  if (now) used.push(now.getHours())
  const first = Math.min(6, ...used)
  return Array.from({ length: Math.max(22, ...used) - first + 1 }, (_, index) => first + index)
}

export function groupByDate(tasks: Task[]) {
  return Map.groupBy(tasks, (task) => task.date)
}

/**
 * Lần lặp đã qua mà không tick, nhưng không còn nợ: đã tới lần mới, hoặc chuỗi đã dừng. Lần mới bị
 * chủ động bỏ thì vẫn tính là đã tới.
 */
export const isMissed = (task: Task, today: DateKey) =>
  Boolean(task.virtual) &&
  task.date < today &&
  ((task.repeatUntil !== null && task.repeatUntil < today) ||
    (task.nextDate !== undefined && task.nextDate <= today))

/** Còn phải làm. Lần lặp bỏ lỡ hoặc kỳ thi đã qua mà không tick thì không tính là còn nợ. */
export const isPending = (task: Task, today: DateKey) =>
  !task.done && !isMissed(task, today) && !(task.exam && task.date < today)

/** Dòng mô tả dưới tiêu đề lịch Tháng và Năm. */
export function describeOpen(tasks: Task[], today: DateKey) {
  if (tasks.length === 0) return 'Chưa có việc nào'
  const count = tasks.filter((task) => isPending(task, today)).length
  return count > 0 ? `Còn ${count} việc chưa xong` : 'Không còn việc nào cần xử lý'
}

/**
 * Việc quá hạn. Việc lặp lại chỉ tính lần gần nhất, và chỉ khi hôm nay không có lần mới,
 * để việc hằng ngày bỏ lỡ một tuần không thành bảy dòng quá hạn. Kỳ thi đã qua thì không còn gì để làm.
 */
export function getOverdue(tasks: Task[], today: DateKey) {
  return tasks
    .filter((task) => task.date < today && isPending(task, today))
    .toSorted((a, b) => a.date.localeCompare(b.date))
}

/**
 * Việc cần quyết định lúc dọn dẹp công việc cuối ngày: quá hạn trước, rồi tới hôm nay. Bỏ kỳ thi vì không dời
 * được, và việc của nhóm vì dời là đổi lịch của người khác. Chưa tới tối thì hôm nay còn làm được,
 * nên `withToday` là false.
 */
export function getReviewTasks(tasks: Task[], today: DateKey, withToday = true) {
  const own = tasks.filter((task) => !task.done && !task.exam && !task.organizationId)
  const todayTasks = withToday ? own.filter((task) => task.date === today) : []
  return [...getOverdue(own, today), ...sortTasks(todayTasks)]
}

/** Việc chưa xong trong `days` ngày sau ngày `from`, theo ngày rồi theo giờ. */
export function getUpcoming(tasks: Task[], from: DateKey, days = 7) {
  const last = shiftDays(from, days)
  const upcoming = tasks.filter((task) => !task.done && task.date > from && task.date <= last)
  return sortTasks(upcoming).toSorted((a, b) => a.date.localeCompare(b.date))
}

/** Việc cá nhân, hoặc việc tổ chức giao cho một trong các `memberIds`. */
export const isOwnTask = (task: Task, memberIds: Set<string>) =>
  !task.organizationId || (task.assigneeId !== null && memberIds.has(task.assigneeId))

/** Việc của một người: việc cá nhân và việc các tổ chức giao cho họ. */
export function getOwnTasks(tasks: Task[], organizations: Organization[], userId: string) {
  const memberIds = new Set(
    organizations.flatMap((organization) =>
      organization.members.filter((member) => member.userId === userId).map((member) => member.id),
    ),
  )
  return tasks.filter((task) => isOwnTask(task, memberIds))
}

export interface TaskFilter {
  text: string
  /** Id của nhãn. */
  label: string
  priority: Priority | ''
  status: 'open' | 'done' | ''
}

/** Kết quả tìm kiếm: từ hôm nay trở đi trước, rồi lùi dần về quá khứ. */
export function searchTasks(
  tasks: Task[],
  filter: TaskFilter,
  today: DateKey,
  courses: Course[] = [],
) {
  const courseText = new Map(courses.map(({ id, name, code }) => [id, `${name} ${code}`]))
  const hasText = createTextFilter(filter.text)
  const matches = tasks.filter((task) => {
    if (filter.label && task.label !== filter.label) return false
    if (filter.priority && task.priority !== filter.priority) return false
    if (filter.status && task.done !== (filter.status === 'done')) return false
    return hasText([
      task.title,
      task.note,
      courseText.get(task.courseId ?? '') ?? '',
      ...task.steps.map((step) => step.title),
    ])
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
