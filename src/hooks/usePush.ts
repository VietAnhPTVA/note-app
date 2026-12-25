import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { disablePush, enablePush, sendTestPush, syncPush } from '../lib/push'

const KEY = ['push']

/** Nhắc việc khi đã đóng app, bật tắt riêng trên từng thiết bị. */
export function usePush() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: KEY, queryFn: syncPush, staleTime: Infinity })
  const toggle = useMutation({
    mutationFn: async (enabled: boolean) => {
      if (enabled) return enablePush()
      await disablePush()
      return false
    },
    onSuccess: (enabled) => client.setQueryData(KEY, enabled),
  })
  const test = useMutation({ mutationFn: sendTestPush })

  return { query, toggle, test }
}

export type Push = ReturnType<typeof usePush>
