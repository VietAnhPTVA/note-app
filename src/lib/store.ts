type Listener = () => void

/**
 * Danh sách lưu trong localStorage, dùng với useSyncExternalStore và tự đồng bộ giữa các tab.
 * Khi có backend, chỉ cần thay file này và hai hook useTasks, useReminderSlots.
 */
export function createListStore<T>(key: string, isItem: (value: unknown) => value is T) {
  const listeners = new Set<Listener>()
  let items = read()

  function read(): T[] {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(data) ? data.filter(isItem) : []
    } catch {
      return []
    }
  }

  function publish(next: T[]) {
    items = next
    listeners.forEach((listener) => listener())
  }

  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) publish(read())
  })

  return {
    get: () => items,
    set(update: (current: T[]) => T[]) {
      const next = update(items)
      // Ghi trước rồi mới cập nhật UI, để UI không báo đã lưu khi localStorage bị đầy.
      localStorage.setItem(key, JSON.stringify(next))
      publish(next)
    },
    subscribe(listener: Listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
