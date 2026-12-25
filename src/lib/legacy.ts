import type { ReminderSlot, Task } from '../types'
import { EMPTY_TASK } from './tasks'

// Bản chưa có tài khoản lưu mọi thứ trong localStorage.
const TASKS_KEY = 'note.tasks'
const REMINDERS_KEY = 'note.reminders'

type LegacyTask = Pick<Task, 'id' | 'title' | 'date' | 'time' | 'done'>

const isTime = (value: unknown) => typeof value === 'string' && /^\d{2}:\d{2}$/.test(value)

function isTask(value: unknown): value is LegacyTask {
  const task = value as LegacyTask | null
  return (
    typeof task === 'object' &&
    task !== null &&
    typeof task.id === 'string' &&
    typeof task.title === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(task.date) &&
    (task.time === null || isTime(task.time)) &&
    typeof task.done === 'boolean'
  )
}

function isReminderSlot(value: unknown): value is ReminderSlot {
  const slot = value as ReminderSlot | null
  return (
    typeof slot === 'object' &&
    slot !== null &&
    typeof slot.id === 'string' &&
    isTime(slot.time) &&
    Array.isArray(slot.days) &&
    typeof slot.enabled === 'boolean'
  )
}

function read<T>(key: string, isItem: (value: unknown) => value is T): T[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(data) ? data.filter(isItem) : []
  } catch {
    return []
  }
}

export function readLegacyData() {
  const tasks = read(TASKS_KEY, isTask).map((task): Task => ({
    ...EMPTY_TASK,
    ...task,
  }))
  return { tasks, slots: read(REMINDERS_KEY, isReminderSlot) }
}

export function clearLegacyData() {
  localStorage.removeItem(TASKS_KEY)
  localStorage.removeItem(REMINDERS_KEY)
}
