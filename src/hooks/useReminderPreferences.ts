import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DEFAULT_PREFERENCES, type ReminderPreferences } from '../../shared/reminders'
import { api } from '../lib/api'
import { isOffline } from '../lib/connection'

const PATH = '/reminders/preferences'
const KEY = [PATH]

/** Cách nhắc của người dùng, chung cho mọi thiết bị. */
export function useReminderPreferences(onSaveError: (error?: Error) => void) {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => api<ReminderPreferences>('GET', PATH),
  })
  const value = query.data ?? DEFAULT_PREFERENCES

  const { mutate } = useMutation({
    // Cùng scope thì gửi lần lượt, lựa chọn cuối luôn được lưu sau cùng.
    scope: { id: PATH },
    mutationFn: (next: ReminderPreferences) => api('PUT', PATH, next),
    onMutate: async (next) => {
      await client.cancelQueries({ queryKey: KEY })
      client.setQueryData(KEY, next)
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: KEY })
      onSaveError()
    },
  })

  return {
    query,
    value,
    update: (changes: Partial<ReminderPreferences>) =>
      isOffline() ? onSaveError() : mutate({ ...value, ...changes }),
  }
}

export type Preferences = ReturnType<typeof useReminderPreferences>
