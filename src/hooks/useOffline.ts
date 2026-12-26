import { useSyncExternalStore } from 'react'
import { isOffline, subscribeConnection } from '../lib/connection'

/** Đang mất mạng hoặc máy chủ không trả lời: chỉ xem được dữ liệu đã lưu trên máy. */
export const useOffline = () => useSyncExternalStore(subscribeConnection, isOffline)
