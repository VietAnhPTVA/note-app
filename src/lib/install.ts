/** Chỉ Chrome, Edge và các trình duyệt cùng nhân có sự kiện này. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

// Lưu theo máy, vì mỗi máy cài riêng.
const HIDDEN_KEY = 'note.installHidden'

let installEvent: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

const notify = () => listeners.forEach((listener) => listener())

function setInstallEvent(event: InstallPromptEvent | null) {
  installEvent = event
  notify()
}

/** Phải nghe từ lúc mở trang, vì trình duyệt chỉ báo cài được một lần. */
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    setInstallEvent(event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => {
    hideInstallCard()
    setInstallEvent(null)
  })
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const canInstall = () => installEvent !== null

export async function installApp() {
  const event = installEvent
  // Mỗi sự kiện chỉ dùng được một lần, người dùng từ chối thì trình duyệt sẽ báo lại sau.
  setInstallEvent(null)
  await event?.prompt()
}

/** iPadOS tự nhận là máy Mac, nên phải nhìn thêm màn hình cảm ứng. */
export const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

export const isAndroid = () => /Android/.test(navigator.userAgent)

export const isInstalled = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ?? false

/** Điện thoại, máy tính bảng chưa mở từ màn hình chính. Máy tính thì chờ trình duyệt báo cài được. */
export const needsInstallGuide = () => (isIos() || isAndroid()) && !isInstalled()

const IN_APP_BROWSERS: [RegExp, string][] = [
  [/Zalo/i, 'Zalo'],
  [/MessengerForiOS|MESSENGER|Orca-Android/i, 'Messenger'],
  [/FBAN|FBAV|FB_IAB/, 'Facebook'],
  [/Instagram/, 'Instagram'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'],
]

/**
 * Tên app đang mở trang này bằng trình duyệt bên trong nó, null nếu là trình duyệt thật. Trình duyệt
 * bên trong app không thêm được vào màn hình chính.
 */
export function getInAppBrowser() {
  if (isInstalled()) return null
  const { userAgent } = navigator
  const known = IN_APP_BROWSERS.find(([pattern]) => pattern.test(userAgent))
  if (known) return known[1]
  // Trình duyệt thật trên iOS luôn có chữ Safari, khung web của Android có chữ wv.
  const isWebView =
    (isIos() && !userAgent.includes('Safari/')) || (isAndroid() && userAgent.includes('; wv)'))
  return isWebView ? 'một app khác' : null
}

/** Trình duyệt nên dùng để thêm app trên máy này. */
export const getMainBrowser = () => (isIos() ? 'Safari' : 'Chrome')

export const isInstallCardHidden = () => localStorage.getItem(HIDDEN_KEY) !== null
export function hideInstallCard() {
  localStorage.setItem(HIDDEN_KEY, '1')
  notify()
}

/** Chỉ iOS có `navigator.standalone`. Đánh dấu để CSS sửa lỗi menu dưới bị khuất, xem index.css. */
export function markIosApp() {
  if ('standalone' in navigator && navigator.standalone) {
    document.documentElement.dataset.iosApp = ''
  }
}
