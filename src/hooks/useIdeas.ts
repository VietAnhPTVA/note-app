import { api } from '../lib/api'
import type { Idea } from '../types'
import { useSyncedList } from './useSyncedList'

export const IDEAS_PATH = '/ideas'

/** Ý tưởng cá nhân. Thêm và sửa nội dung nằm ở `IdeaDialog`, để lưu lỗi vẫn còn chữ đã gõ. */
export function useIdeas(onSaveError: () => void) {
  const { items: ideas, query, save } = useSyncedList<Idea>(IDEAS_PATH, onSaveError)

  const actions = {
    update: (id: string, changes: Partial<Pick<Idea, 'directions' | 'status'>>) =>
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

export type IdeaActions = ReturnType<typeof useIdeas>['actions']
