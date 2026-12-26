// Service worker: hiện nhắc việc cả khi đã đóng app. Không lưu cache nên app vẫn cần mạng để mở.

const isReview = (tag) => tag.startsWith('review-')
const isReminder = (tag) => tag.startsWith('reminder-') || isReview(tag)

async function showNotice({ title, body, tag }) {
  await self.registration.showNotification(title, {
    body,
    tag,
    icon: '/icon-192.png',
    badge: '/badge.png',
    lang: 'vi',
  })
  // Lời nhắc của khung giờ trước đã cũ, chỉ giữ cái mới nhất.
  if (!isReminder(tag)) return
  const shown = await self.registration.getNotifications()
  for (const notification of shown) {
    if (isReminder(notification.tag) && notification.tag !== tag) notification.close()
  }
}

async function openApp(tag) {
  const [client] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  if (!client) return self.clients.openWindow(isReview(tag) ? '/?view=review' : '/')
  client.postMessage({ openedTag: tag })
  return client.focus()
}

self.addEventListener('install', () => self.skipWaiting())
// Máy chủ gửi khi đến khung giờ.
self.addEventListener('push', (event) => event.waitUntil(showNotice(event.data.json())))
// App đang mở cũng nhắc, qua cùng một chỗ để hai bên không hiện trùng.
self.addEventListener('message', (event) => event.waitUntil(showNotice(event.data)))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(openApp(event.notification.tag))
})
