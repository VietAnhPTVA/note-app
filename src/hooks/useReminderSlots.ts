import { api } from '../lib/api'
import { createId } from '../lib/id'
import type { ReminderSlot } from '../types'
import { useSyncedList } from './useSyncedList'

export function useReminderSlots(onSaveError: (error?: Error) => void) {
  const { items: slots, query, save } = useSyncedList<ReminderSlot>('/reminders', onSaveError)

  const actions = {
    add: (input: Pick<ReminderSlot, 'time' | 'days'>) => {
      const slot = { ...input, id: createId(), enabled: true }
      save({
        apply: (items) => [...items, slot].toSorted((a, b) => a.time.localeCompare(b.time)),
        send: () => api('POST', '/reminders', slot),
      })
    },
    setEnabled: (id: string, enabled: boolean) =>
      save({
        apply: (items) => items.map((slot) => (slot.id === id ? { ...slot, enabled } : slot)),
        send: () => api('PATCH', `/reminders/${id}`, { enabled }),
      }),
    remove: (id: string) =>
      save({
        apply: (items) => items.filter((slot) => slot.id !== id),
        send: () => api('DELETE', `/reminders/${id}`),
      }),
  }

  return { slots, query, actions }
}

export type ReminderActions = ReturnType<typeof useReminderSlots>['actions']
