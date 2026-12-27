import { getInAppBrowser, getMainBrowser } from '../lib/install'
import { PageLink } from './PageLink'

/** Nhắc trước khi đăng nhập, để không phải đăng nhập lại lần nữa ở trình duyệt thật. */
export function InAppNotice() {
  const inApp = getInAppBrowser()
  if (!inApp) return null
  const browser = getMainBrowser()

  return (
    <section className="card auth-notice" aria-label={`Mở bằng ${browser}`}>
      <strong>Nên mở bằng {browser}</strong>
      <p>
        Bạn đang mở trong {inApp}, nơi này không thêm được app vào màn hình chính. Sao chép link rồi
        dán vào {browser}.
      </p>
      <PageLink />
    </section>
  )
}
