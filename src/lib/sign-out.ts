import { authClient, unwrap } from './auth'
import { clearOfflineStore } from './offline-store'
import { removePushSubscription } from './push'

const PENDING_KEY = 'note.signOutPending'

/** Đã bấm đăng xuất nhưng máy chủ chưa biết, nên cookie đăng nhập vẫn còn. */
export const isSignOutPending = () => localStorage.getItem(PENDING_KEY) !== null

export async function finishSignOut() {
  await unwrap(authClient.signOut())
  localStorage.removeItem(PENDING_KEY)
}

/** Bỏ đăng ký push trước, để người dùng sau trên máy này không tự nhận nhắc việc. */
export async function signOut() {
  localStorage.setItem(PENDING_KEY, '1')
  await Promise.all([clearOfflineStore(), removePushSubscription()])
  // Người đăng nhập sau bắt đầu ở trang chủ, không phải trang của người trước.
  window.history.replaceState(null, '', window.location.pathname)
  // Mất mạng thì tải lại để bỏ dữ liệu trong bộ nhớ, `SignOutScreen` làm nốt.
  await finishSignOut().catch(() => window.location.reload())
}
