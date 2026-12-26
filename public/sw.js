// Service worker: hiện nhắc việc cả khi đã đóng app, và giữ giao diện để mở được app khi mất mạng.
// Lúc build, `vite-offline.ts` thêm APP_BUILD vào đầu file. Lúc dev không có nên không lưu gì.

const { version, files } = self.APP_BUILD ?? { version: 'dev', files: [] }
const CACHE = `app-${version}`
/** Máy chủ chưa trả lời sau chừng này thì mở bằng bản trên máy. */
const PAGE_TIMEOUT_MS = 4_000

async function install() {
  const cache = await caches.open(CACHE)
  // Thiếu một file là bỏ cả bản, service worker cũ và bản cũ vẫn dùng tiếp.
  await cache.addAll(files.map((file) => new Request(file, { cache: 'no-cache' })))
  await self.skipWaiting()
}

async function deleteOldCaches() {
  const names = await caches.keys()
  await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))
}

/** Luôn hỏi máy chủ trước, để vừa deploy xong là người dùng thấy bản mới. */
async function openPage(request) {
  const saved = await caches.match('/')
  if (!saved) return fetch(request)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PAGE_TIMEOUT_MS)
  try {
    const response = await fetch(request, { cache: 'no-cache', signal: controller.signal })
    return response.ok ? response : saved
  } catch {
    return saved
  } finally {
    clearTimeout(timer)
  }
}

const POMODORO_TAG = 'note-pomodoro'
const isReview = (tag) => tag.startsWith('review-')
const isReminder = (tag) => tag.startsWith('reminder-') || isReview(tag)

// Android và Chrome trên máy tính hiện được tối đa hai nút. iPhone bỏ qua, bấm vào thông báo để chọn.
const TASK_ACTIONS = [
  { action: 'done', title: 'Đã xong' },
  { action: 'snooze', title: 'Hoãn 1 tiếng' },
]
const MINUTE_MS = 60_000
const SAVE_TIMEOUT_MS = 20_000

async function showNotice({ title, body, tag, taskId, date, time }) {
  await self.registration.showNotification(title, {
    body,
    tag,
    icon: '/icon-192.png',
    badge: '/badge.png',
    lang: 'vi',
    data: { taskId, date, time },
    // Thiếu ngày giờ là thông báo không hoãn được, ví dụ báo chưa lưu được.
    actions: taskId && time ? TASK_ACTIONS : [],
  })
  // Lời nhắc của khung giờ trước đã cũ, chỉ giữ cái mới nhất.
  if (!isReminder(tag)) return
  const shown = await self.registration.getNotifications()
  for (const notification of shown) {
    if (isReminder(notification.tag) && notification.tag !== tag) notification.close()
  }
}

function getUrl(tag, taskId) {
  if (taskId) return `/?task=${encodeURIComponent(taskId)}`
  if (tag === POMODORO_TAG) return '/?view=focus'
  return isReview(tag) ? '/?view=review' : '/'
}

async function openApp({ tag, data }) {
  const taskId = data?.taskId
  const [client] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  if (!client) return self.clients.openWindow(getUrl(tag, taskId))
  client.postMessage({ openedTag: tag, taskId })
  return client.focus()
}

/** Lưu lựa chọn trên nút của thông báo. Cookie đăng nhập tự đi kèm vì cùng địa chỉ. */
async function save(action, { taskId, date, time }) {
  const id = encodeURIComponent(taskId)
  const [method, path, body] =
    action === 'done'
      ? ['POST', `/api/tasks/${id}/done`, {}]
      : [
          'PUT',
          `/api/reminders/snoozes/${id}`,
          // Bỏ phần giây như trong app, để nhắc đúng phút.
          { date, time, remindAt: new Date((Math.floor(Date.now() / MINUTE_MS) + 60) * MINUTE_MS) },
        ]
  const response = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`Máy chủ trả về ${response.status}`)
}

async function decide(action, { title, tag, data }) {
  try {
    await save(action, data)
  } catch (error) {
    console.error('Chưa lưu được lựa chọn trên thông báo:', error)
    // Mất mạng hoặc đã đăng xuất. Báo lại thay vì tự mở app, vì trình duyệt có thể chặn khi chờ lâu.
    const body = 'Chưa lưu được. Bấm vào đây để chọn lại trong app.'
    return showNotice({ title, body, tag, taskId: data.taskId })
  }
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const client of clients) client.postMessage({ decidedTaskId: data.taskId })
}

/** Lời nhắc từ máy chủ. Báo cả cho app đang mở, để app khỏi báo hết giờ Pomodoro thêm lần nữa. */
async function receive(notice) {
  await showNotice(notice)
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const client of clients) client.postMessage({ pushedTag: notice.tag })
}

self.addEventListener('install', (event) => event.waitUntil(install()))
self.addEventListener('activate', (event) => event.waitUntil(deleteOldCaches()))
// Không đụng tới /api và các trang công khai, những địa chỉ đó đi thẳng ra mạng.
self.addEventListener('fetch', (event) => {
  const { request } = event
  const { origin, pathname } = new URL(request.url)
  if (request.method !== 'GET' || origin !== self.location.origin || !files.includes(pathname)) return
  if (pathname === '/') return event.respondWith(openPage(request))
  event.respondWith(caches.match(pathname).then((saved) => saved ?? fetch(request)))
})
// Máy chủ gửi khi đến khung giờ.
self.addEventListener('push', (event) => event.waitUntil(receive(event.data.json())))
// App đang mở cũng nhắc, qua cùng một chỗ để hai bên không hiện trùng.
self.addEventListener('message', (event) => event.waitUntil(showNotice(event.data)))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { action, notification } = event
  event.waitUntil(action ? decide(action, notification) : openApp(notification))
})
