export type Theme = 'light' | 'dark' | 'system'

// Trùng với đoạn script trong index.html, đoạn đó tô đúng nền trước khi React chạy.
const THEME_KEY = 'note.theme'
const PAGE_COLORS = { light: '#f4f4f6', dark: '#0f1113' }

/** Mặc định là Sáng, không tự theo máy, để người chưa chọn gì thấy đúng giao diện gốc. */
export function readTheme(): Theme {
  const saved = localStorage.getItem(THEME_KEY)
  return saved === 'dark' || saved === 'system' ? saved : 'light'
}

export function applyTheme() {
  const theme = readTheme()
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches
  const resolved = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme
  document.documentElement.dataset.theme = resolved
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', PAGE_COLORS[resolved])
}

export function saveTheme(theme: Theme) {
  localStorage.setItem(THEME_KEY, theme)
  applyTheme()
}

/** Theo máy khi đang chọn Theo máy, và theo tab khác khi đổi ở đó. */
export function watchTheme() {
  applyTheme()
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme)
  window.addEventListener('storage', applyTheme)
}
