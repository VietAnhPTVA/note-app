import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { GoogleCalendarStatus } from '../../shared/google-calendar'
import { api } from '../lib/api'

const PATH = '/google-calendar'
const KEY = [PATH]

const isFirstSync = (status: GoogleCalendarStatus | undefined) =>
  Boolean(status?.connected && !status.syncedAt && !status.error)

export function useGoogleCalendar() {
  const client = useQueryClient()
  const { data: status, isError, refetch } = useQuery({
    queryKey: KEY,
    queryFn: () => api<GoogleCalendarStatus>('GET', PATH),
    refetchInterval: ({ state }) => (isFirstSync(state.data) ? 2_000 : 60_000),
  })
  const onSuccess = (next: GoogleCalendarStatus) => {
    client.setQueryData(KEY, next)
    void client.invalidateQueries({ queryKey: ['/tasks'] })
  }

  const connect = useMutation({
    mutationFn: () =>
      api<{ url: string }>('POST', `${PATH}/connect`, {
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    onSuccess: ({ url }) => window.location.assign(url),
  })
  const sync = useMutation({
    mutationFn: () => api<GoogleCalendarStatus>('POST', `${PATH}/sync`),
    onSuccess,
  })
  const disconnect = useMutation({
    mutationFn: () => api<GoogleCalendarStatus>('DELETE', PATH),
    onSuccess,
  })

  return { status, isError, refetch, isFirstSync: isFirstSync(status), connect, sync, disconnect }
}

export type GoogleCalendar = ReturnType<typeof useGoogleCalendar>
