import type { QueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { OFFLINE_MAX_AGE_MS } from '../lib/offline-store'
import type { Idea } from '../types'
import { useSyncedList } from './useSyncedList'

export type IdeaChanges = Partial<Pick<Idea, 'directions' | 'status'>>

export const IDEAS_PATH = '/ideas'

export const prefetchIdeas = (client: QueryClient) =>
  client.prefetchQuery({
    queryKey: [IDEAS_PATH],
    queryFn: () => api<Idea[]>('GET', IDEAS_PATH),
    gcTime: OFFLINE_MAX_AGE_MS,
  })

/** Ý tưởng cá nhân. Thêm và sửa nội dung nằm ở `IdeaDialog`, để lưu lỗi vẫn còn chữ đã gõ. */
export function useIdeas(onSaveError: (error?: Error) => void) {
  const { items: ideas, query, save } = useSyncedList<Idea>(IDEAS_PATH, onSaveError)

  const actions = {
    update: (id: string, changes: IdeaChanges) =>
      save({
        apply: (items) => items.map((idea) => (idea.id === id ? { ...idea, ...changes } : idea)),
        send: () => api('PATCH', `${IDEAS_PATH}/${id}`, changes),
      }),
    remove: (id: string) =>
      save({
        apply: (items) => items.filter((idea) => idea.id !== id),
        send: () => api('DELETE', `${IDEAS_PATH}/${id}`),
      }),
    restore: (idea: Idea) =>
      save({ apply: (items) => [...items, idea], send: () => api('POST', IDEAS_PATH, idea) }),
  }

  return { ideas, query, actions }
}
