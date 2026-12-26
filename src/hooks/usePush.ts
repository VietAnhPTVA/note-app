import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { disablePush, enablePush, isPushBlocked, sendTestPush, syncPush } from '../lib/push'
import { resetInvites, stopInvites } from '../lib/push-invite'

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
    onSuccess: (enabled, wanted) => {
      client.setQueryData(KEY, enabled)
      if (enabled) resetInvites()
      else if (!wanted || isPushBlocked()) stopInvites()
    },
  })
  const test = useMutation({ mutationFn: sendTestPush })

  return { query, toggle, test }
}

export type Push = ReturnType<typeof usePush>
