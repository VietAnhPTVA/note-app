import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { api } from '../lib/api'
import { isOffline } from '../lib/connection'
import { OFFLINE_MAX_AGE_MS } from '../lib/offline-store'
import type { DateKey } from '../types'
import { useOffline } from './useOffline'

const SAVE_DELAY_MS = 700

/** Ghi chú của một ngày, tự lưu khi ngừng gõ, rời ngày hoặc rời tab. */
export function useDayNote(date: DateKey, onSaveError: (error?: Error) => void) {
  const client = useQueryClient()
  const offline = useOffline()
  const path = `/day-notes/${date}`
  const query = useQuery({
    queryKey: [path],
    queryFn: () => api<{ content: string }>('GET', path),
    gcTime: OFFLINE_MAX_AGE_MS,
  })
  // null là chưa gõ gì, nên hiện đúng nội dung trên máy chủ.
  const [draft, setDraft] = useState<string | null>(null)
  const unsaved = useRef<string | null>(null)

  const { mutate, isError, isPending, isSuccess } = useMutation({
    // Cùng scope thì gửi lần lượt, bản gõ sau luôn được lưu sau.
    scope: { id: path },
    mutationFn: (content: string) => api('PUT', path, { content }),
    onMutate: async (content) => {
      await client.cancelQueries({ queryKey: [path] })
      client.setQueryData([path], { content })
    },
    onError: (error, content) => {
      unsaved.current ??= content
      onSaveError(error)
    },
  })

  const save = useEffectEvent(() => {
    if (unsaved.current === null) return
    // Giữ lại chữ đang gõ dở, có mạng thì lưu.
    if (isOffline()) return onSaveError()
    const content = unsaved.current
    unsaved.current = null
    mutate(content)
  })

  useEffect(() => {
    if (draft === null) return
    const timer = setTimeout(() => save(), SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [draft])

  useEffect(() => {
    if (!offline) save()
  }, [offline])

  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') save()
    }
    document.addEventListener('visibilitychange', saveWhenHidden)
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden)
      save()
    }
  }, [])

  const saved = query.data?.content ?? ''
  const content = draft ?? saved
  const offlineStatus = content === saved ? 'Chỉ xem' : 'Chờ có mạng để lưu'

  return {
    query,
    offline,
    content,
    setContent: (content: string) => {
      unsaved.current = content
      setDraft(content)
    },
    status: offline
      ? offlineStatus
      : isError
        ? 'Chưa lưu được'
        : isPending
          ? 'Đang lưu…'
          : isSuccess
            ? 'Đã lưu'
            : '',
  }
}
