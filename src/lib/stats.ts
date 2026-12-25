import { addDays, addMonths, addWeeks, format, startOfMonth, startOfWeek } from 'date-fns'
import type { DateKey, Label, Task } from '../types'
import { fromKey, toKey } from './date'
import { findLabel } from './labels'
import { groupByDate } from './tasks'

export type StatUnit = 'week' | 'month'

export interface Period {
  start: DateKey
  /** Ngày cuối, tính cả ngày này. */
  end: DateKey
  label: string
  done: number
  total: number
}

export const percent = ({ done, total }: { done: number; total: number }) =>
  total === 0 ? null : Math.round((done / total) * 100)

const count = (tasks: Task[]) => ({
  done: tasks.filter((task) => task.done).length,
  total: tasks.length,
})

/** `amount` tuần hoặc tháng gần nhất, cũ trước mới sau. Kỳ hiện tại chỉ tính đến hôm nay. */
export function getPeriods(tasks: Task[], today: DateKey, unit: StatUnit, amount: number) {
  const now = fromKey(today)
  const [first, add] =
    unit === 'week'
      ? [startOfWeek(now, { weekStartsOn: 1 }), addWeeks]
      : [startOfMonth(now), addMonths]

  return Array.from({ length: amount }, (_, index): Period => {
    const startDate = add(first, index - amount + 1)
    const start = toKey(startDate)
    const endDate = addDays(add(startDate, 1), -1)
    const periodEnd = toKey(endDate)
    const end = periodEnd > today ? today : periodEnd
    return {
      start,
      end,
      label:
        unit === 'week'
          ? `${format(startDate, 'dd/MM')} – ${format(endDate, 'dd/MM')}`
          : `Tháng ${startDate.getMonth() + 1}`,
      ...count(tasks.filter((task) => task.date >= start && task.date <= end)),
    }
  })
}

export function countByLabel(tasks: Task[], { start, end }: Period, labels: Label[]) {
  const inPeriod = tasks.filter((task) => task.date >= start && task.date <= end)
  return [...labels, undefined]
    .map((label) => ({
      label,
      ...count(inPeriod.filter((task) => findLabel(labels, task.label) === label)),
    }))
    .filter((row) => row.total > 0)
}

/**
 * Chuỗi ngày xong hết việc. Ngày không có việc thì bỏ qua, không làm đứt chuỗi.
 * Hôm nay chưa xong cũng chưa làm đứt, vì vẫn còn thời gian.
 */
export function getStreak(tasks: Task[], today: DateKey) {
  const days = [...groupByDate(tasks.filter((task) => task.date <= today))].toSorted(([a], [b]) =>
    a.localeCompare(b),
  )
  let current = 0
  let best = 0
  for (const [date, dayTasks] of days) {
    if (dayTasks.every((task) => task.done)) current++
    else if (date !== today) current = 0
    best = Math.max(best, current)
  }
  return { current, best }
}
