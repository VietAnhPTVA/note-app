interface Notice {
  title: string
  body: string
  /** Thông báo cùng tag thì cái sau thay cái trước. */
  tag: string
}

export function showSystemNotification({ title, ...options }: Notice, onOpen: () => void) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    const notification = new Notification(title, { ...options, icon: '/favicon.svg' })
    notification.onclick = () => {
      window.focus()
      onOpen()
      notification.close()
    }
  } catch {
    // Chrome trên Android chỉ cho hiện thông báo qua service worker. Trong app vẫn báo.
  }
}
