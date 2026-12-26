let offline = !navigator.onLine
const listeners = new Set<() => void>()

/**
 * Gọi sau mỗi lần hỏi máy chủ. Trình duyệt chỉ biết có Wi-Fi hay không, nên máy chủ có trả lời
 * hay không mới là căn cứ chính.
 */
export function setOffline(next: boolean) {
  if (next === offline) return
  offline = next
  listeners.forEach((listener) => listener())
}

export const isOffline = () => offline

export function subscribeConnection(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Proxy trả các mã này khi máy chủ tắt hoặc đang khởi động lại. */
export const isGatewayError = (status: number) => status >= 502 && status <= 504

window.addEventListener('offline', () => setOffline(true))
window.addEventListener('online', () => setOffline(false))
