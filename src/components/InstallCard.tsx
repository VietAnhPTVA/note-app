import { X } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { useInstall } from '../hooks/useInstall'
import { INVITES_INSTALL } from '../lib/install-invite'
import { hideInstallCard, isInstallCardHidden, subscribeInstall } from '../lib/install'

/** Lời mời ở trang Ngày trên điện thoại. Đóng là thôi hiện, sau này vẫn thêm được từ Menu. */
export function InstallCard({ onInstall }: { onInstall: () => void }) {
  const { available, oneTap } = useInstall()
  const hidden = useSyncExternalStore(subscribeInstall, isInstallCardHidden)
  if (!INVITES_INSTALL || hidden || !available) return null

  return (
    <section className="install-card" aria-label="Thêm app vào màn hình chính">
      <img src="/icon-192.png" width={44} height={44} alt="" />
      <div>
        <strong>Thêm BusyBamboo vào màn hình chính</strong>
        <p>Bấm biểu tượng là mở app, không cần tìm lại link.</p>
        <button className="button" onClick={onInstall}>
          {oneTap ? 'Cài app' : 'Xem cách thêm'}
        </button>
      </div>
      <button
        className="icon-button"
        aria-label="Ẩn lời mời thêm app"
        onClick={hideInstallCard}
      >
        <X />
      </button>
    </section>
  )
}
