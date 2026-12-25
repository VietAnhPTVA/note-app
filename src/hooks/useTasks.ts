import { useSyncExternalStore } from 'react'
import { createId } from '../lib/id'
import { createListStore } from '../lib/store'
import { isTask } from '../lib/tasks'
import type { DateKey, Task, TaskInput } from '../types'

const store = createListStore<Task>('note.tasks', isTask)

const patch = (id: string, changes: Partial<Task>) =>
  store.set((tasks) => tasks.map((task) => (task.id === id ? { ...task, ...changes } : task)))

const actions = {
  add: (input: TaskInput) =>
    store.set((tasks) => [...tasks, { ...input, id: createId(), done: false }]),
  update: (id: string, input: TaskInput) => patch(id, input),
  setDone: (id: string, done: boolean) => patch(id, { done }),
  remove: (id: string) => store.set((tasks) => tasks.filter((task) => task.id !== id)),
  restore: (task: Task) => store.set((tasks) => [...tasks, task]),
  moveTo: (ids: string[], date: DateKey) =>
    store.set((tasks) => tasks.map((task) => (ids.includes(task.id) ? { ...task, date } : task))),
}

export type TaskActions = typeof actions

export function useTasks() {
  return { tasks: useSyncExternalStore(store.subscribe, store.get), actions }
}
