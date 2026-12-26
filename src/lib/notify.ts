interface Notice {
  title: string
  body: string
  /** Thông báo cùng tag thì cái sau thay cái trước. */
  tag: string
}

/** Nghe người dùng chọn xong cho một việc bằng nút trên thông báo. Trả về hàm để thôi nghe. */
export function onTaskDecided(onDecide: (taskId: string) => void) {
  const listen = ({ data }: MessageEvent) => {
    if (data?.decidedTaskId) onDecide(data.decidedTaskId)
  }
  navigator.serviceWorker?.addEventListener('message', listen)
  return () => navigator.serviceWorker?.removeEventListener('message', listen)
}

/** Nghe lời nhắc có tag này vừa được máy chủ gửi tới và đã hiện. Trả về hàm để thôi nghe. */
export function onNoticePushed(tag: string, onPushed: () => void) {
  const listen = ({ data }: MessageEvent) => {
    if (data?.pushedTag === tag) onPushed()
  }
  navigator.serviceWorker?.addEventListener('message', listen)
  return () => navigator.serviceWorker?.removeEventListener('message', listen)
}

/** Hiện thông báo của hệ thống khi app đang mở. */
export async function showSystemNotification(notice: Notice, onOpen: () => void) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return

  // Android chỉ cho hiện qua service worker. Bấm vào thì `onNotificationOpen` nhận được.
  const registration = await navigator.serviceWorker?.getRegistration()
  if (registration?.active) return registration.active.postMessage(notice)

  const { title, body, tag } = notice
  const notification = new Notification(title, { body, tag, icon: '/icon-192.png' })
  notification.onclick = () => {
    window.focus()
    onOpen()
    notification.close()
  }
}

/**
 * Nghe người dùng bấm vào thông báo có tag bắt đầu bằng `prefix`. `onOpen` nhận id của việc nếu
 * thông báo là của một việc. Trả về hàm để thôi nghe.
 */
export function onNotificationOpen(prefix: string, onOpen: (taskId?: string) => void) {
  const listen = ({ data }: MessageEvent) => {
    if (data?.openedTag?.startsWith(prefix)) onOpen(data.taskId)
  }
  navigator.serviceWorker?.addEventListener('message', listen)
  return () => navigator.serviceWorker?.removeEventListener('message', listen)
}
