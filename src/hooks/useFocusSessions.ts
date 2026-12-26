import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { FocusSession } from '../../shared/pomodoro'
import { api } from '../lib/api'
import { getPending, sendPending, SESSIONS_PATH, subscribePending } from '../lib/focus-outbox'
import { OFFLINE_MAX_AGE_MS } from '../lib/offline-store'
import { pomodoro } from '../lib/pomodoro'
import { useOffline } from './useOffline'

const RETRY_MS = 30_000

const merge = (saved: FocusSession[], added: FocusSession[]) => {
  const ids = new Set(saved.map(({ id }) => id))
  return [...saved, ...added.filter(({ id }) => !ids.has(id))]
}

/** Thời gian tập trung của tài khoản, gồm cả phiên chưa gửi được lên máy chủ. Cũ trước mới sau. */
export function useFocusSessions(userId: string) {
  const client = useQueryClient()
  const offline = useOffline()
  const pending = useSyncExternalStore(subscribePending, getPending)
  const [attempt, setAttempt] = useState(0)

  // Danh sách có thể dài nên không hỏi lại định kỳ, chỉ tải khi mở app và khi quay lại tab.
  const { data } = useQuery({
    queryKey: [SESSIONS_PATH],
    queryFn: () => api<FocusSession[]>('GET', SESSIONS_PATH),
    gcTime: OFFLINE_MAX_AGE_MS,
  })

  useEffect(() => pomodoro.claim(userId), [userId])

  useEffect(() => {
    if (offline || pending.length === 0) return
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const onSent = (sent: FocusSession[]) => {
      client.setQueryData<FocusSession[]>([SESSIONS_PATH], (saved) => saved && merge(saved, sent))
      void client.invalidateQueries({ queryKey: [SESSIONS_PATH] })
    }
    sendPending(userId, onSent).catch(() => {
      if (!stopped) timer = setTimeout(() => setAttempt((count) => count + 1), RETRY_MS)
    })
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [client, userId, offline, pending, attempt])

  return useMemo(
    () =>
      merge(
        data ?? [],
        pending.filter((item) => item.userId === null || item.userId === userId),
      ).toSorted((a, b) => a.endedAt.localeCompare(b.endedAt)),
    [data, pending, userId],
  )
}
