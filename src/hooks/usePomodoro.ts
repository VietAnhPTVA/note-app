import { useSyncExternalStore } from 'react'
import { getPomodoro, subscribe, timeLeft } from '../lib/pomodoro'
import { useNow } from './useNow'

/** Trạng thái Pomodoro. Component dùng hook này render lại mỗi giây khi đồng hồ đang chạy. */
export function usePomodoro() {
  const state = useSyncExternalStore(subscribe, getPomodoro)
  const running = state.endsAt !== null
  const now = useNow(running ? 1000 : 60_000)
  return { state, running, left: timeLeft(state, now.getTime()) }
}
