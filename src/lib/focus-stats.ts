import type { FocusSession } from '../../shared/pomodoro'
import type { DateKey, Task } from '../types'
import type { Period } from './stats'

export const NO_TASK = 'Không chọn việc'

export interface FocusTotal {
  minutes: number
  /** Số phiên chạy hết giờ. */
  completed: number
  /** Số phút của các phiên bỏ dở, đã nằm trong `minutes`. */
  partial: number
}

export function sumSessions(sessions: FocusSession[]): FocusTotal {
  const partial = sessions.filter((session) => !session.completed)
  const sum = (items: FocusSession[]) => items.reduce((total, { minutes }) => total + minutes, 0)
  return {
    minutes: sum(sessions),
    completed: sessions.length - partial.length,
    partial: sum(partial),
  }
}

export const inPeriod = (sessions: FocusSession[], { start, end }: { start: DateKey; end: DateKey }) =>
  sessions.filter(({ date }) => date >= start && date <= end)

/** Việc đổi tên thì theo tên mới, việc đã xóa thì theo tên lúc tập trung. */
export const createTitleFinder = (tasks: Task[]) => {
  const titles = new Map(tasks.map(({ id, title }) => [id, title]))
  return ({ taskId, title }: Pick<FocusSession, 'taskId' | 'title'>) =>
    taskId === null ? NO_TASK : (titles.get(taskId) ?? title ?? 'Việc đã xóa')
}

/** Gom theo tên, nên các lần của một việc lặp lại nằm chung. Nhiều nhất trước, không chọn việc cuối cùng. */
export function groupByTitle(sessions: FocusSession[], tasks: Task[]) {
  const findTitle = createTitleFinder(tasks)
  const groups = new Map<string, FocusSession[]>()
  for (const session of sessions) {
    const title = findTitle(session)
    groups.set(title, [...(groups.get(title) ?? []), session])
  }
  return [...groups]
    .map(([title, items]) => ({ title, ...sumSessions(items) }))
    .toSorted(
      (a, b) =>
        Number(a.title === NO_TASK) - Number(b.title === NO_TASK) || b.minutes - a.minutes,
    )
}

export const describeTotal = ({ completed }: FocusTotal) =>
  completed > 0 ? `${completed} phiên` : 'Chưa đủ phiên'

/** Kỳ tập trung nhiều nhất, kỳ mới hơn được ưu tiên khi bằng nhau. */
export const findBest = <T extends { total: FocusTotal; period: Period }>(rows: T[]) =>
  rows.reduce<T | null>(
    (best, row) =>
      row.total.minutes > 0 && row.total.minutes >= (best?.total.minutes ?? 0) ? row : best,
    null,
  )
