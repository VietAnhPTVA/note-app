import type { Query } from '@tanstack/react-query'
import type {
  PersistedClient,
  PersistQueryClientProviderProps,
} from '@tanstack/react-query-persist-client'
import { get, update } from 'idb-keyval'
import type { CurrentUser } from '../types'

/** Không có mạng lâu hơn mức này thì dữ liệu trên máy bị bỏ, vì lịch đã quá cũ. */
export const OFFLINE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000
const KEY = 'offline'
/** Đổi khi dữ liệu từ API đổi cấu trúc, để bản cũ trên máy không làm hỏng giao diện mới. */
const DATA_VERSION = '1'
/** Kho riêng và tài liệu cố ý không có ở đây. */
const SAVED_PATHS = [
  '/tasks',
  '/labels',
  '/courses',
  '/ideas',
  '/organizations',
  '/reminders',
  '/reminders/preferences',
  '/reminders/snoozes',
  '/pomodoro/sessions',
]

interface Saved {
  user: CurrentUser
  client?: PersistedClient
}

// Trình duyệt chặn IndexedDB hoặc hết chỗ: app vẫn chạy, chỉ không xem được khi mất mạng.
async function change(updater: (saved: Saved | undefined) => Saved | undefined) {
  try {
    await update<Saved | undefined>(KEY, updater)
  } catch (error) {
    console.error('Chưa lưu được dữ liệu để xem khi mất mạng:', error)
  }
}

async function read() {
  try {
    return await get<Saved>(KEY)
  } catch {
    return undefined
  }
}

/** Người dùng của dữ liệu trên máy, null khi không có hoặc đã quá cũ. */
export async function readOfflineUser() {
  const saved = await read()
  if (!saved?.client || Date.now() - saved.client.timestamp > OFFLINE_MAX_AGE_MS) return null
  return saved.user
}

/** Bắt đầu cho lưu dữ liệu của người này. Dữ liệu của người khác thì xóa. */
export const openOfflineStore = ({ id, name, email }: CurrentUser) =>
  change((saved) => ({
    user: { id, name, email },
    client: saved?.user.id === id ? saved.client : undefined,
  }))

export const clearOfflineStore = () => change(() => undefined)

const isSaved = ({ queryKey: [path], state }: Query) =>
  state.data !== undefined &&
  typeof path === 'string' &&
  (SAVED_PATHS.includes(path) || path.startsWith('/day-notes/'))

export function createPersistOptions(
  userId: string,
): PersistQueryClientProviderProps['persistOptions'] {
  let lastSaved = 0
  // Chỉ ghi khi chỗ lưu còn mở cho đúng người, để tab khác chưa kịp đăng xuất không ghi lại.
  const write = (client?: PersistedClient) =>
    change((saved) => (saved?.user.id === userId ? { ...saved, client } : saved))

  return {
    maxAge: OFFLINE_MAX_AGE_MS,
    buster: DATA_VERSION,
    dehydrateOptions: { shouldDehydrateQuery: isSaved },
    hydrateOptions: { defaultOptions: { queries: { gcTime: OFFLINE_MAX_AGE_MS } } },
    persister: {
      persistClient: async (client) => {
        const times = client.clientState.queries.map(({ state }) => state.dataUpdatedAt)
        const total = times.reduce((sum, time) => sum + time, 0)
        // React Query gọi cả lúc bắt đầu tải và lúc tải lỗi, khi đó chưa có gì mới.
        if (total === lastSaved) return
        lastSaved = total
        // Tuổi tính từ lần tải được gần nhất, không phải từ lần mở app gần nhất.
        await write({ ...client, timestamp: Math.max(...times) })
      },
      restoreClient: async () => {
        const saved = await read()
        return saved?.user.id === userId ? saved.client : undefined
      },
      removeClient: () => write(undefined),
    },
  }
}
