import { useState } from 'react'

const MESSAGES = {
  granted: 'Thông báo của trình duyệt đang bật.',
  denied:
    'Trình duyệt đang chặn thông báo. Mở phần quyền của trang cạnh thanh địa chỉ để cho phép lại. Trong lúc đó app vẫn nhắc ngay trên trang.',
  default: 'Cho phép thông báo để được nhắc cả khi bạn đang ở tab hoặc ứng dụng khác.',
  unsupported: 'Trình duyệt này không hỗ trợ thông báo. App vẫn nhắc ngay trên trang.',
}

export function NotificationPermission() {
  const [permission, setPermission] = useState<keyof typeof MESSAGES>(() =>
    'Notification' in window ? Notification.permission : 'unsupported',
  )

  return (
    <div className="card notice">
      <p>{MESSAGES[permission]}</p>
      {permission === 'default' && (
        <button
          className="button"
          onClick={async () => setPermission(await Notification.requestPermission())}
        >
          Cho phép thông báo
        </button>
      )}
      <p className="hint">Bạn cần giữ app mở trong một tab để được nhắc đúng giờ.</p>
    </div>
  )
}
