import { useEffect, useEffectEvent, useState } from 'react'
import { toKey } from '../lib/date'
import { buildReminder, getDueSlots } from '../lib/reminders'
import type { ReminderSlot, Task } from '../types'

// Lưu mốc kiểm tra để mở lại app vẫn nhắc khung giờ vừa lỡ, và nhiều tab không nhắc trùng.
const LAST_CHECK_KEY = 'note.lastReminderCheck'
const CHECK_INTERVAL_MS = 15_000

export interface ReminderAlert {
  title: string
  body: string
}

function showSystemNotification({ title, body }: ReminderAlert, onOpen: () => void) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    const notification = new Notification(title, {
      body,
      icon: '/favicon.svg',
      tag: 'note-reminder',
    })
    notification.onclick = () => {
      window.focus()
      onOpen()
      notification.close()
    }
  } catch {
    // Chrome trên Android chỉ cho hiện thông báo qua service worker. Banner trong app vẫn hiện.
  }
}

interface Options {
  slots: ReminderSlot[]
  tasks: Task[]
  /** Dữ liệu đã tải xong. Kiểm tra sớm hơn thì khung giờ vừa lỡ bị tính là đã nhắc. */
  ready: boolean
  onOpen: () => void
}

export function useReminderAlert({ slots, tasks, ready, onOpen }: Options) {
  const [alert, setAlert] = useState<ReminderAlert | null>(null)

  const check = useEffectEvent(() => {
    const now = new Date()
    const lastCheck = Number(localStorage.getItem(LAST_CHECK_KEY)) || now.getTime()
    localStorage.setItem(LAST_CHECK_KEY, String(now.getTime()))
    if (getDueSlots(slots, new Date(lastCheck), now).length === 0) return

    const reminder = buildReminder(tasks, toKey(now))
    if (!reminder) return
    setAlert(reminder)
    showSystemNotification(reminder, onOpen)
  })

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
