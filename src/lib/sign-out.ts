import { authClient, unwrap } from './auth'
import { clearOfflineStore } from './offline-store'
import { hidePendingTitles, sendPending } from './focus-outbox'
import { pomodoro } from './pomodoro'
import { removePushSubscription } from './push'

const PENDING_KEY = 'note.signOutPending'

/** Đã bấm đăng xuất nhưng máy chủ chưa biết, nên cookie đăng nhập vẫn còn. */
export const isSignOutPending = () => localStorage.getItem(PENDING_KEY) !== null

export async function finishSignOut() {
  await unwrap(authClient.signOut())
  localStorage.removeItem(PENDING_KEY)
}

/** Dừng đồng hồ và gửi nốt các phiên. Chưa gửi được thì lần sau người này đăng nhập sẽ gửi. */
async function closeFocus() {
  const userId = pomodoro.close()
  if (userId) await sendPending(userId, () => {}).catch(() => undefined)
  hidePendingTitles()
}

/** Bỏ đăng ký push trước, để người dùng sau trên máy này không tự nhận nhắc việc. */
export async function signOut() {
  localStorage.setItem(PENDING_KEY, '1')
  await Promise.all([clearOfflineStore(), removePushSubscription(), closeFocus()])
  // Người đăng nhập sau bắt đầu ở trang chủ, không phải trang của người trước.
  window.history.replaceState(null, '', window.location.pathname)
  // Mất mạng thì tải lại để bỏ dữ liệu trong bộ nhớ, `SignOutScreen` làm nốt.
  await finishSignOut().catch(() => window.location.reload())
}
