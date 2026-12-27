import { useEffect, useRef } from 'react'
import { api } from '../lib/api'
import { isInstalled } from '../lib/install'
import type { DateKey } from '../types'

/**
 * Báo máy chủ hôm nay có mở app, mỗi ngày một lần. App để ở nền qua đêm thì chờ tới lúc người dùng
 * mở ra xem mới báo.
 */
export function useVisit(today: DateKey, offline: boolean) {
  const reportedDay = useRef<DateKey | null>(null)

  useEffect(() => {
    const report = () => {
      if (offline || document.visibilityState === 'hidden' || reportedDay.current === today) return
      reportedDay.current = today
      api('POST', '/visits', { installed: isInstalled() }).catch(() => {
        reportedDay.current = null
      })
    }
    report()
    document.addEventListener('visibilitychange', report)
    return () => document.removeEventListener('visibilitychange', report)
  }, [today, offline])
}
