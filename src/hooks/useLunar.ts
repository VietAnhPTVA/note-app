import { useSyncExternalStore } from 'react'
import { isLunarShown, subscribeLunar } from '../lib/lunar-setting'

/** Người dùng có bật hiện ngày âm không. */
export const useLunar = () => useSyncExternalStore(subscribeLunar, isLunarShown)
