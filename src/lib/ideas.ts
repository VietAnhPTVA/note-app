import type { Direction, IdeaStatus } from '../../shared/ideas'
import type { DateKey, Idea, Task } from '../types'
import { createTextFilter } from './text'

export const IDEA_STATUS_NAMES: Record<IdeaStatus, string> = {
  new: 'Mới ghi',
  doing: 'Đang làm',
  done: 'Đã xong',
}

const STATUS_ORDER: IdeaStatus[] = ['doing', 'new', 'done']

export interface IdeaFilter {
  text: string
  status: IdeaStatus | ''
}

/** Ý tưởng đang làm lên trước, đã xong xuống cuối, trong mỗi nhóm thì mới ghi nằm trên. */
export function searchIdeas(ideas: Idea[], filter: IdeaFilter) {
  const hasText = createTextFilter(filter.text)
  return ideas
    .filter(
      (idea) =>
        (!filter.status || idea.status === filter.status) &&
        hasText([idea.title, idea.note, ...idea.directions.map((item) => item.title)]),
    )
    .toSorted(
      (a, b) =>
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
        b.createdAt.localeCompare(a.createdAt),
    )
}

/** Việc tạo ra từ hướng này. Việc đã thành chuỗi lặp lại thì lấy lần sắp tới. */
export function findDirectionTask({ taskId }: Direction, tasks: Task[], today: DateKey) {
  if (!taskId) return
  return (
    tasks.find((task) => task.id === taskId) ??
    tasks.find((task) => task.seriesId === taskId && task.date >= today)
  )
}

/** Hướng đã lên lịch thì theo việc của nó. Chuỗi lặp lại không có lúc xong nên theo ô tick riêng. */
export const isDirectionDone = (direction: Direction, task: Task | undefined) =>
  task && !task.seriesId ? task.done : direction.done

/** Các hướng đi kèm việc đã lên lịch và trạng thái xong. */
export const getDirections = (idea: Idea, tasks: Task[], today: DateKey) =>
  idea.directions.map((direction) => {
    const task = findDirectionTask(direction, tasks, today)
    return { direction, task, done: isDirectionDone(direction, task) }
  })
