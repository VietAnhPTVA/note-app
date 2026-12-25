import type { DateKey, Task } from '../types'

/** Việc chưa xong lên trước, sau đó theo giờ. Việc không đặt giờ nằm sau việc có giờ. */
export function sortTasks(tasks: Task[]) {
  return tasks.toSorted(
    (a, b) => Number(a.done) - Number(b.done) || (a.time ?? '99').localeCompare(b.time ?? '99'),
  )
}

export function groupByDate(tasks: Task[]) {
  return Map.groupBy(tasks, (task) => task.date)
}

export const getOverdue = (tasks: Task[], today: DateKey) =>
  tasks
    .filter((task) => !task.done && task.date < today)
    .toSorted((a, b) => a.date.localeCompare(b.date))

export function isTask(value: unknown): value is Task {
  const task = value as Task | null
  return (
    typeof task === 'object' &&
    task !== null &&
    typeof task.id === 'string' &&
    typeof task.title === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(task.date) &&
    (task.time === null || /^\d{2}:\d{2}$/.test(task.time)) &&
    typeof task.done === 'boolean'
  )
}
