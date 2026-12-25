import { useSyncExternalStore } from 'react'
import { createId } from '../lib/id'
import { isReminderSlot } from '../lib/reminders'
import { createListStore } from '../lib/store'
import type { ReminderSlot } from '../types'

const store = createListStore<ReminderSlot>('note.reminders', isReminderSlot)

const actions = {
  add: (input: Pick<ReminderSlot, 'time' | 'days'>) =>
    store.set((slots) =>
      [...slots, { ...input, id: createId(), enabled: true }].toSorted((a, b) =>
        a.time.localeCompare(b.time),
      ),
    ),
  setEnabled: (id: string, enabled: boolean) =>
    store.set((slots) => slots.map((slot) => (slot.id === id ? { ...slot, enabled } : slot))),
  remove: (id: string) => store.set((slots) => slots.filter((slot) => slot.id !== id)),
}

export type ReminderActions = typeof actions

export function useReminderSlots() {
  return { slots: useSyncExternalStore(store.subscribe, store.get), actions }
}
