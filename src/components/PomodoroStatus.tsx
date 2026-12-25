import { useEffect, useEffectEvent } from 'react'
import { usePomodoro } from '../hooks/usePomodoro'
import { onNotificationOpen, showSystemNotification } from '../lib/notify'
import { beep, formatLeft, PHASE_NAMES, pomodoro, type Phase } from '../lib/pomodoro'

const TAG = 'note-pomodoro'

interface Props {
  onOpen: () => void
  onFinish: (message: string) => void
}

/** Luôn có mặt khi app mở: báo khi hết chặng và hiện giờ còn lại cạnh mục Tập trung. */
export function PomodoroStatus({ onOpen, onFinish }: Props) {
  const { state, running, left } = usePomodoro()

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
    if (!running) return
    // Dôi ra một chút, vì hẹn giờ có thể chạy sớm hơn đồng hồ vài mili giây.
    const delay = Math.max(0, (state.endsAt ?? 0) - Date.now()) + 50
    const timer = setTimeout(() => finish(), delay)
    return () => clearTimeout(timer)
  }, [running, state.endsAt])

  return running ? <span className="nav-badge">{formatLeft(left)}</span> : null
}
