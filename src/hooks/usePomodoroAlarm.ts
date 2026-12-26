import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import { getPhaseNotice, POMODORO_TAG, type Phase } from '../../shared/pomodoro'
import { onNoticePushed, onNotificationOpen, showSystemNotification } from '../lib/notify'
import { beep, getPomodoro, pomodoro, subscribe } from '../lib/pomodoro'
import { syncPomodoroAlarm } from '../lib/pomodoro-alarm'

/** Trễ hơn chừng này nghĩa là máy vừa ngủ hoặc app vừa mở lại. */
const LATE_MS = 3_000

interface Options {
  /** Thiết bị này nhận được thông báo từ máy chủ. */
  pushEnabled: boolean
  offline: boolean
  /** Số phiên của một ngày đã lưu vào tài khoản, để biết lúc nào tới lượt nghỉ dài. */
  countDone?: (date: string) => number
  onOpen: () => void
  onFinish: (message: string, phase: Phase) => void
}

/** Báo khi hết chặng, dù đang ở trang nào. Khóa máy hoặc đóng app thì máy chủ báo thay. */
export function usePomodoroAlarm({ pushEnabled, offline, countDone, onOpen, onFinish }: Options) {
  const { endsAt } = useSyncExternalStore(subscribe, getPomodoro)

  const finish = useEffectEvent((isSilent: boolean) => {
    const phase = pomodoro.finish(Date.now(), countDone)
    if (!phase) return
    const notice = getPhaseNotice(phase)
    onFinish(notice.body, phase)
    if (isSilent) return
    beep()
    void showSystemNotification(notice, onOpen)
  })
  const open = useEffectEvent(onOpen)

  useEffect(() => {
    const stops = [
      onNotificationOpen(POMODORO_TAG, () => open()),
      onNoticePushed(POMODORO_TAG, () => finish(true)),
    ]
    return () => stops.forEach((stop) => stop())
  }, [])

  useEffect(() => {
    if (endsAt === null) return
    // Dôi ra một chút, vì hẹn giờ có thể chạy sớm hơn đồng hồ vài mili giây.
    const delay = Math.max(0, endsAt - Date.now()) + 50
    const timer = setTimeout(() => {
      // Vừa quay lại app thì dòng báo trên màn hình là đủ, vì máy chủ đã gửi thông báo rồi. Tab ẩn
      // cũng bị trình duyệt cho chạy trễ tới một phút, nhưng lúc đó vẫn phải báo.
      const isLate = Date.now() - endsAt > LATE_MS
      finish(isLate && document.visibilityState === 'visible')
    }, delay)
    return () => clearTimeout(timer)
  }, [endsAt])

  useEffect(() => {
    if (pushEnabled && !offline) void syncPomodoroAlarm()
  }, [endsAt, pushEnabled, offline])
}
