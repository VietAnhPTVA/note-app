import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import type { ReminderPreferences } from '../../shared/reminders'
import { onNotificationOpen, onTaskDecided, showSystemNotification } from '../lib/notify'
import { getReminders, type Reminder } from '../lib/reminders'
import type { ReminderSlot, Snooze, Task } from '../types'

// Lưu mốc kiểm tra để mở lại app vẫn nhắc khung giờ vừa lỡ, và nhiều tab không nhắc trùng.
const LAST_CHECK_KEY = 'note.lastReminderCheck'
const SHOWN_KEY = 'note.shownReminders'
const MAX_SHOWN = 100
const CHECK_INTERVAL_MS = 15_000

function readShown(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SHOWN_KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

/** Chỉ giữ lời nhắc chưa hiện trên trình duyệt này, và ghi lại là đã hiện. */
function takeUnshown(reminders: Reminder[]) {
  if (reminders.length === 0) return reminders
  const shown = readShown()
  const fresh = reminders.filter(({ tag }) => !shown.includes(tag))
  const next = [...shown, ...fresh.map(({ tag }) => tag)].slice(-MAX_SHOWN)
  localStorage.setItem(SHOWN_KEY, JSON.stringify(next))
  return fresh
}

interface Options {
  slots: ReminderSlot[]
  tasks: Task[]
  preferences: ReminderPreferences
  snoozes: Snooze[]
  /** Thiết bị này cũng nhận nhắc từ máy chủ. */
  pushEnabled: boolean
  /** Dữ liệu đã tải xong. Kiểm tra sớm hơn thì khung giờ vừa lỡ bị tính là đã nhắc. */
  ready: boolean
  onOpen: () => void
  /** Mở bảng chọn Đã xong, hoãn hay để mai cho một việc. */
  onOpenTask: (taskId: string) => void
  onOpenReview: () => void
}

export function useReminderAlert({
  slots,
  tasks,
  preferences,
  snoozes,
  pushEnabled,
  ready,
  onOpen,
  onOpenTask,
  onOpenReview,
}: Options) {
  const client = useQueryClient()
  const [alerts, setAlerts] = useState<Reminder[]>([])
  const dismissTask = (taskId: string) =>
    setAlerts((current) => current.filter((item) => item.taskId !== taskId))

  const open = useEffectEvent((taskId?: string) => (taskId ? onOpenTask(taskId) : onOpen()))
  const check = useEffectEvent((isCatchUp: boolean) => {
    const to = new Date()
    const from = new Date(Number(localStorage.getItem(LAST_CHECK_KEY)) || to.getTime())
    localStorage.setItem(LAST_CHECK_KEY, String(to.getTime()))

    const reminders = takeUnshown(getReminders({ slots, tasks, preferences, snoozes, from, to }))
    if (reminders.length === 0) return
    setAlerts((current) => [
      // Nhắc tổng hợp mới thay cho cái cũ, còn mỗi việc báo riêng.
      ...current.filter(
        ({ kind }) => kind !== 'slot' || !reminders.some((reminder) => reminder.kind === 'slot'),
      ),
      ...reminders,
    ])
    // Lúc vừa mở app, những gì đã lỡ thì máy chủ đã gửi thông báo rồi.
    if (isCatchUp && pushEnabled) return
    for (const reminder of reminders) {
      void showSystemNotification(reminder, () =>
        reminder.kind === 'review' ? onOpenReview() : open(reminder.taskId),
      )
    }
  })
  const refreshTask = useEffectEvent((taskId: string) => {
    dismissTask(taskId)
    void client.invalidateQueries()
  })
  const openReview = useEffectEvent(onOpenReview)

  useEffect(() => {
    const stops = ['reminder-', 'task-', 'eve-'].map((prefix) =>
      onNotificationOpen(prefix, (taskId) => open(taskId)),
    )
    stops.push(onNotificationOpen('review-', () => openReview()))
    stops.push(onTaskDecided((taskId) => refreshTask(taskId)))
    return () => stops.forEach((stop) => stop())
  }, [])

  useEffect(() => {
    if (!ready) return
    const firstCheck = setTimeout(() => check(true))
    const timer = setInterval(() => check(false), CHECK_INTERVAL_MS)
    return () => {
      clearTimeout(firstCheck)
      clearInterval(timer)
    }
  }, [ready])

  return {
    alerts,
    /** Đã quyết định xong một việc thì bỏ mọi lời nhắc của việc đó. */
    dismissTask,
    dismiss: (tag: string) => setAlerts((current) => current.filter((item) => item.tag !== tag)),
  }
}
