import { useSyncExternalStore } from 'react'
import { canInstall, installApp, subscribeInstall } from '../lib/install'

/** Chỉ hiện khi trình duyệt cho biết cài được và app chưa cài. */
export function InstallApp() {
  const installable = useSyncExternalStore(subscribeInstall, canInstall)
  if (!installable) return null

  return (
    <div className="card setting">
      <div>
        <h2>Cài BusyBamboo thành ứng dụng</h2>
        <p className="hint">Mở từ màn hình chính trong cửa sổ riêng, không cần vào trình duyệt.</p>
      </div>
      <button className="button" onClick={() => void installApp()}>
        Cài app
      </button>
    </div>
  )
}
