import { api } from '../lib/api'
import { createId } from '../lib/id'
import type { DateKey, Task, TaskInput } from '../types'
import { useSyncedList } from './useSyncedList'

interface Options {
  /** Nơi nhận việc mới: id tổ chức, hoặc null là việc cá nhân. */
  organizationId: string | null
  onSaveError: () => void
}

export function useTasks({ organizationId, onSaveError }: Options) {
  const { items: tasks, query, save } = useSyncedList<Task>('/tasks', onSaveError)

  const patch = (ids: string[], changes: Partial<Task>) =>
    save({
      apply: (items) =>
        items.map((task) => (ids.includes(task.id) ? { ...task, ...changes } : task)),
      send: () => Promise.all(ids.map((id) => api('PATCH', `/tasks/${id}`, changes))),
    })

  const create = (task: Task) =>
    save({ apply: (items) => [...items, task], send: () => api('POST', '/tasks', task) })

  const actions = {
    add: (input: TaskInput) => create({ ...input, id: createId(), done: false, organizationId }),
    update: (id: string, input: TaskInput) => patch([id], input),
    setDone: (id: string, done: boolean) => patch([id], { done }),
    remove: (id: string) =>
      save({
        apply: (items) => items.filter((task) => task.id !== id),
        send: () => api('DELETE', `/tasks/${id}`),
      }),
    restore: create,
    moveTo: (ids: string[], date: DateKey) => patch(ids, { date }),
  }

  return { tasks, query, actions }
}

export type TaskActions = ReturnType<typeof useTasks>['actions']
