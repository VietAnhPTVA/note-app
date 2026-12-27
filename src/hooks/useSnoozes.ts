import { api } from '../lib/api'
import type { Snooze, Task } from '../types'
import { useSyncedList } from './useSyncedList'

const PATH = '/reminders/snoozes'

/** Lời nhắc đã hẹn lại của người dùng, chung cho mọi thiết bị. */
export function useSnoozes(onSaveError: (error?: Error) => void) {
  const { items: snoozes, query, save } = useSyncedList<Snooze>(PATH, onSaveError)
  const pathOf = (task: Task) => `${PATH}/${encodeURIComponent(task.id)}`

  const actions = {
    set: (task: Task, at: Date) => {
      const { id, date, time } = task
      if (!time) return
      const snooze = { date, time, remindAt: at.toISOString() }
      save({
        apply: (items) => [...items.filter((item) => item.id !== id), { id, ...snooze }],
        send: () => api('PUT', pathOf(task), snooze),
      })
    },
    remove: (task: Task) =>
      save({
        apply: (items) => items.filter((item) => item.id !== task.id),
        send: () => api('DELETE', pathOf(task)),
      }),
  }

  return { snoozes, query, actions }
}
