import type { DateKey, Organization, Task } from '../types'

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
