/** Chỉ Chrome, Edge và các trình duyệt cùng nhân có sự kiện này. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

let installEvent: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function setInstallEvent(event: InstallPromptEvent | null) {
  installEvent = event
  listeners.forEach((listener) => listener())
}

/** Phải nghe từ lúc mở trang, vì trình duyệt chỉ báo cài được một lần. */
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    setInstallEvent(event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setInstallEvent(null))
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

export const isInstalled = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ?? false

/** Chỉ iOS có `navigator.standalone`. Đánh dấu để CSS sửa lỗi menu dưới bị khuất, xem index.css. */
export function markIosApp() {
  if ('standalone' in navigator && navigator.standalone) {
    document.documentElement.dataset.iosApp = ''
  }
}
