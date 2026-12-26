import { api, ApiError } from './api'
import { isInstalled, isIos } from './install'

export type PushSupport = 'supported' | 'insecure' | 'needs-install' | 'unsupported'

export function getPushSupport(): PushSupport {
  if (!window.isSecureContext) return 'insecure'
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    return 'supported'
  }
  return isIos() && !isInstalled() ? 'needs-install' : 'unsupported'
}

export const PUSH_UNSUPPORTED: Record<Exclude<PushSupport, 'supported'>, string> = {
  insecure:
    'Trình duyệt chỉ cho bật khi mở app bằng https hoặc localhost. App vẫn nhắc ngay trên trang khi đang mở.',
  'needs-install':
    'Trên iPhone, iPad cần cài app trước: bấm nút Chia sẻ, chọn “Thêm vào MH chính”, rồi mở BusyBamboo từ màn hình chính và bật ở đây. Cần iOS 16.4 trở lên.',
  unsupported: 'Trình duyệt này không hỗ trợ. App vẫn nhắc ngay trên trang khi đang mở.',
}

export const PUSH_BLOCKED =
  'Bạn đang chặn thông báo của BusyBamboo. Mở phần quyền của trang cạnh thanh địa chỉ, cho phép thông báo rồi tải lại trang.'

/** Chỉ hỏi khi `getPushSupport` là supported. */
export const isPushBlocked = () => Notification.permission === 'denied'

/** Lỗi từ máy chủ đã có câu tiếng Việt, lỗi của trình duyệt thì không. */
export const pushErrorMessage = (error: Error) =>
  error instanceof ApiError
    ? `${error.message}.`
    : 'Trình duyệt chưa đăng ký được với dịch vụ thông báo. Kiểm tra mạng rồi thử lại.'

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

/** Lỗi thì bỏ qua: máy chủ cũng tự thôi gửi khi phiên đăng nhập kết thúc. */
export async function removePushSubscription() {
  if (getPushSupport() !== 'supported') return
  await getSubscription()
    .then((subscription) => subscription?.unsubscribe())
    .catch(() => undefined)
}
