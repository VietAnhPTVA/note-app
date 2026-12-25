import { useEffect, useState } from 'react'

/** Thời điểm hiện tại, cập nhật theo chu kỳ và ngay khi người dùng quay lại tab. */
export function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const tick = () => setNow(new Date())
    const timer = setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [intervalMs])

  return now
}
