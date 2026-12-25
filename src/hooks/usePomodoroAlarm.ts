import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import { onNotificationOpen, showSystemNotification } from '../lib/notify'
import {
  beep,
  getPomodoro,
  PHASE_NAMES,
  pomodoro,
  subscribe,
  type Phase,
} from '../lib/pomodoro'

const TAG = 'note-pomodoro'

interface Options {
  onOpen: () => void
  onFinish: (message: string) => void
}

/** Báo khi hết chặng, dù đang ở trang nào. */
export function usePomodoroAlarm({ onOpen, onFinish }: Options) {
  const { endsAt } = useSyncExternalStore(subscribe, getPomodoro)

  const finish = useEffectEvent(() => {
    const phase: Phase | null = pomodoro.finish(Date.now())
    if (!phase) return
    const message =
      phase === 'focus' ? 'Hết phiên tập trung. Nghỉ một chút nhé.' : 'Hết giờ nghỉ. Làm tiếp nhé.'
    beep()
    onFinish(message)
    void showSystemNotification(
      { title: PHASE_NAMES[phase], body: message, tag: TAG },
      onOpen,
    )
  })
  const open = useEffectEvent(onOpen)

  useEffect(() => onNotificationOpen(TAG, () => open()), [])

  useEffect(() => {
    if (endsAt === null) return
    // Dôi ra một chút, vì hẹn giờ có thể chạy sớm hơn đồng hồ vài mili giây.
    const delay = Math.max(0, endsAt - Date.now()) + 50
    const timer = setTimeout(() => finish(), delay)
    return () => clearTimeout(timer)
  }, [endsAt])
}
