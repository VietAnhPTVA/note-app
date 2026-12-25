import { parse, startOfDay } from 'date-fns'
import type { DateKey, ReminderSlot, Task } from '../types.ts'
import { shiftDays, toKey } from './date.ts'
import { getOverdue } from './tasks.ts'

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

/** Kỳ thi ngày mai, nhắc trước một hôm để còn chuẩn bị. */
function describeExams(tasks: Task[], today: DateKey) {
  const exams = tasks.filter(
    (task) => task.exam && !task.done && task.date === shiftDays(today, 1),
  )
  return exams
    .map(({ title, time, exam }) =>
      [title, time && `lúc ${time}`, exam?.room && `phòng ${exam.room}`].filter(Boolean).join(' '),
    )
    .join(', ')
}

/** Nội dung nhắc việc, hoặc null nếu không còn việc nào chưa xong và ngày mai không thi. */
export function buildReminder(tasks: Task[], today: DateKey) {
  const exams = describeExams(tasks, today)
  const open = tasks.filter((task) => !task.done && task.date === today)
  const overdue = getOverdue(tasks, today)
  if (open.length + overdue.length === 0) {
    return exams ? { title: 'Ngày mai bạn có lịch thi', body: exams } : null
  }

  const counts = [
    open.length > 0 && `${open.length} việc hôm nay`,
    overdue.length > 0 && `${overdue.length} việc quá hạn`,
  ].filter(Boolean)
  const all = [...open, ...overdue]
  const titles = all.slice(0, 3).map((task) => task.title)
  const rest = all.length - titles.length

  return {
    title: `Chưa xong ${counts.join(' và ')}`,
    body:
      titles.join(', ') +
      (rest > 0 ? ` và ${rest} việc khác` : '') +
      (exams && `. Ngày mai thi: ${exams}`),
  }
}

export interface Reminder {
  title: string
  body: string
  /** Mỗi khung giờ một tag: trình duyệt gộp thông báo trùng tag, nên app và máy chủ cùng nhắc vẫn chỉ hiện một. */
  tag: string
}

/** Lời nhắc cho các khung giờ rơi vào khoảng (from, to], null nếu không có gì để nhắc. */
export function getReminder(
  slots: ReminderSlot[],
  tasks: Task[],
  from: Date,
  to: Date,
): Reminder | null {
  const lastTime = getDueSlots(slots, from, to)
    .map((slot) => slot.time)
    .toSorted()
    .at(-1)
  const content = lastTime && buildReminder(tasks, toKey(to))
  return content ? { ...content, tag: `reminder-${toKey(to)}-${lastTime}` } : null
}
