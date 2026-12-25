import { api } from './api'
import { authClient } from './auth'
import { isInstalled, isIos } from './install'

export type PushSupport = 'supported' | 'insecure' | 'needs-install' | 'unsupported'

export function getPushSupport(): PushSupport {
  if (!window.isSecureContext) return 'insecure'
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    return 'supported'
  }
  return isIos() && !isInstalled() ? 'needs-install' : 'unsupported'
}

export function registerServiceWorker() {
  navigator.serviceWorker
    ?.register('/sw.js')
    .catch((error) => console.error('Chưa đăng ký được service worker:', error))
}

const getSubscription = async () =>
  (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()

async function saveSubscription(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON()
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  await api('PUT', '/push/subscription', { endpoint, keys, timeZone })
}

const toBase64Url = (buffer: ArrayBuffer | null | undefined) =>
  buffer &&
  btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

/** Đăng ký với dịch vụ push của trình duyệt. Máy chủ đã đổi khóa thì phải bỏ đăng ký cũ trước. */
async function subscribe() {
  const { publicKey } = await api<{ publicKey: string }>('GET', '/push/key')
  const { pushManager } = await navigator.serviceWorker.ready
  const current = await pushManager.getSubscription()
  if (current && toBase64Url(current.options.applicationServerKey) !== publicKey) {
    await current.unsubscribe()
  }
  await saveSubscription(
    await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }),
  )
}

/** Mỗi lần mở app: báo lại đăng ký cho máy chủ, vì endpoint, múi giờ và phiên đăng nhập có thể đã đổi. */
export async function syncPush() {
  if (getPushSupport() !== 'supported' || Notification.permission !== 'granted') return false
  if (!(await getSubscription())) return false
  await subscribe()
  return true
}

/** Trả về false khi người dùng không cho phép thông báo. */
export async function enablePush() {
  if ((await Notification.requestPermission()) !== 'granted') return false
  await subscribe()
  return true
}

export async function disablePush() {
  await api('DELETE', '/push/subscription')
  await (await getSubscription())?.unsubscribe()
}

export const sendTestPush = () => api('POST', '/push/test')

/** Bỏ đăng ký trước khi đăng xuất, để người dùng sau trên máy này không tự nhận nhắc việc. */
export async function signOut() {
  if (getPushSupport() === 'supported') {
    await getSubscription()
      .then((subscription) => subscription?.unsubscribe())
      .catch(() => undefined)
  }
  await authClient.signOut()
  // Người đăng nhập sau bắt đầu ở trang chủ, không phải trang của người trước.
  window.history.replaceState(null, '', window.location.pathname)
}
