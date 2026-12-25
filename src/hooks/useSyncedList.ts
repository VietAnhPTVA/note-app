import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'

interface Change<T> {
  /** Sửa danh sách trên màn hình ngay, không đợi máy chủ. */
  apply: (items: T[]) => T[]
  /** Gửi thay đổi lên máy chủ. */
  send: () => Promise<unknown>
}

const REFETCH_MS = 30_000
const EMPTY: never[] = []

/** Danh sách lưu trên máy chủ. Đổi trên màn hình trước, máy chủ từ chối thì trả lại như cũ. */
export function useSyncedList<T>(path: string, onSaveError: () => void) {
  const client = useQueryClient()
  const key = [path]

  const query = useQuery({
    queryKey: key,
    queryFn: () => api<T[]>('GET', path),
    refetchInterval: REFETCH_MS,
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
    onError: (_error, _change, previous) => {
      client.setQueryData(key, previous)
      onSaveError()
    },
    onSettled: () => {
      // Còn thay đổi đang chờ gửi thì chưa tải lại, để dữ liệu cũ không đè lên màn hình.
      if (client.isMutating({ mutationKey: key }) === 1) {
        void client.invalidateQueries({ queryKey: key })
      }
    },
  })

  return { items: query.data ?? (EMPTY as T[]), query, save: mutate }
}
