import { useEffect, useEffectEvent, useState } from 'react'
import { onNotificationOpen, showSystemNotification } from '../lib/notify'
import { getReminder, type Reminder } from '../lib/reminders'
import type { ReminderSlot, Task } from '../types'

// Lưu mốc kiểm tra để mở lại app vẫn nhắc khung giờ vừa lỡ, và nhiều tab không nhắc trùng.
const LAST_CHECK_KEY = 'note.lastReminderCheck'
const CHECK_INTERVAL_MS = 15_000

interface Options {
  slots: ReminderSlot[]
  tasks: Task[]
  /** Dữ liệu đã tải xong. Kiểm tra sớm hơn thì khung giờ vừa lỡ bị tính là đã nhắc. */
  ready: boolean
  onOpen: () => void
}

export function useReminderAlert({ slots, tasks, ready, onOpen }: Options) {
  const [alert, setAlert] = useState<Reminder | null>(null)

  const check = useEffectEvent(() => {
    const now = new Date()
    const lastCheck = Number(localStorage.getItem(LAST_CHECK_KEY)) || now.getTime()
    localStorage.setItem(LAST_CHECK_KEY, String(now.getTime()))

    const reminder = getReminder(slots, tasks, new Date(lastCheck), now)
    if (!reminder) return
    setAlert(reminder)
    void showSystemNotification(reminder, onOpen)
  })
  const open = useEffectEvent(onOpen)

  useEffect(() => onNotificationOpen('reminder-', () => open()), [])

  useEffect(() => {
    if (!ready) return
    const firstCheck = setTimeout(() => check())
    const timer = setInterval(() => check(), CHECK_INTERVAL_MS)
    return () => {
      clearTimeout(firstCheck)
      clearInterval(timer)
    }
  }, [ready])

  return { alert, dismiss: () => setAlert(null) }
}
