// Giữ tiền tố cũ `note.` như các khóa khác. Lưu theo từng máy, giống giao diện Sáng, Tối.
const LUNAR_KEY = 'note.lunar'
const listeners = new Set<() => void>()

export const isLunarShown = () => localStorage.getItem(LUNAR_KEY) !== null

export function setLunarShown(shown: boolean) {
  if (shown) localStorage.setItem(LUNAR_KEY, '1')
  else localStorage.removeItem(LUNAR_KEY)
  listeners.forEach((listener) => listener())
}

export function subscribeLunar(listener: () => void) {
  listeners.add(listener)
  // Đổi ở tab khác.
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}
