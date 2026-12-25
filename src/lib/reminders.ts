import { parse, startOfDay } from 'date-fns'
import type { DateKey, ReminderSlot, Task } from '../types'
import { getOverdue } from './tasks'

/** Các khung giờ của ngày `to` rơi vào khoảng (from, to]. */
export function getDueSlots(slots: ReminderSlot[], from: Date, to: Date) {
  const dayStart = startOfDay(to)
  // Lần kiểm tra trước ở hôm qua thì tính từ đầu hôm nay, gồm cả khung 00:00.
  const after = from < dayStart ? dayStart.getTime() - 1 : from.getTime()

  return slots.filter((slot) => {
    if (!slot.enabled || !slot.days.includes(to.getDay())) return false
    const at = parse(slot.time, 'HH:mm', to).getTime()
    return at > after && at <= to.getTime()
  })
}

/** Nội dung nhắc việc, hoặc null nếu không còn việc nào chưa xong. */
export function buildReminder(tasks: Task[], today: DateKey) {
  const open = tasks.filter((task) => !task.done && task.date === today)
  const overdue = getOverdue(tasks, today)
  if (open.length + overdue.length === 0) return null

  const counts = [
    open.length > 0 && `${open.length} việc hôm nay`,
    overdue.length > 0 && `${overdue.length} việc quá hạn`,
  ].filter(Boolean)
  const all = [...open, ...overdue]
  const titles = all.slice(0, 3).map((task) => task.title)
  const rest = all.length - titles.length

  return {
    title: `Chưa xong ${counts.join(' và ')}`,
    body: titles.join(', ') + (rest > 0 ? ` và ${rest} việc khác` : ''),
  }
}

export function isReminderSlot(value: unknown): value is ReminderSlot {
  const slot = value as ReminderSlot | null
  return (
    typeof slot === 'object' &&
    slot !== null &&
    typeof slot.id === 'string' &&
    /^\d{2}:\d{2}$/.test(slot.time) &&
    Array.isArray(slot.days) &&
    typeof slot.enabled === 'boolean'
  )
}
