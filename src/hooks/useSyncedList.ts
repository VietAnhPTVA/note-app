import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { isOffline } from '../lib/connection'
import { OFFLINE_MAX_AGE_MS } from '../lib/offline-store'
import { useOffline } from './useOffline'

interface Change<T> {
  /** Sửa danh sách trên màn hình ngay, không đợi máy chủ. */
  apply: (items: T[]) => T[]
  /** Gửi thay đổi lên máy chủ. */
  send: () => Promise<unknown>
}

const REFETCH_MS = 30_000
/** Hỏi dày hơn khi máy chủ không trả lời, để biết sớm là đã dùng lại được. */
const OFFLINE_REFETCH_MS = 10_000
const EMPTY: never[] = []

/** Danh sách lưu trên máy chủ. Đổi trên màn hình trước, máy chủ từ chối thì trả lại như cũ. */
export function useSyncedList<T>(path: string, onSaveError: (error?: Error) => void) {
  const client = useQueryClient()
  const key = [path]
  const offline = useOffline()

  const query = useQuery({
    queryKey: key,
    queryFn: () => api<T[]>('GET', path),
    refetchInterval: offline ? OFFLINE_REFETCH_MS : REFETCH_MS,
    gcTime: OFFLINE_MAX_AGE_MS,
  })

  const { mutate } = useMutation({
    mutationKey: key,
    // Cùng scope thì gửi lần lượt, nên tick rồi bỏ tick thật nhanh vẫn đúng thứ tự.
    scope: { id: path },
    mutationFn: ({ send }: Change<T>) => send(),
    onMutate: async ({ apply }) => {
      await client.cancelQueries({ queryKey: key })
      const previous = client.getQueryData<T[]>(key)
      client.setQueryData<T[]>(key, (items = []) => apply(items))
      return previous
    },
    onError: (error, _change, previous) => {
      client.setQueryData(key, previous)
      onSaveError(error)
    },
    onSettled: () => {
      // Còn thay đổi đang chờ gửi thì chưa tải lại, để dữ liệu cũ không đè lên màn hình.
      if (client.isMutating({ mutationKey: key }) === 1) {
        void client.invalidateQueries({ queryKey: key })
      }
    },
  })

  /** Mất mạng thì báo ngay, không đổi màn hình để không ai tưởng là đã lưu. */
  const save = (change: Change<T>) => (isOffline() ? onSaveError() : mutate(change))

  return { items: query.data ?? (EMPTY as T[]), query, save }
}
