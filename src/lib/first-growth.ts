// Lưu theo máy, chỉ là lời giải thích nên không cần đồng bộ.
const STORAGE_KEY = 'note.firstGrowth'

/** Đúng cho lần đầu tick xong một việc trên máy này, các lần sau thì thôi. */
export function takeFirstGrowth() {
  if (localStorage.getItem(STORAGE_KEY) !== null) return false
  localStorage.setItem(STORAGE_KEY, '1')
  return true
}
