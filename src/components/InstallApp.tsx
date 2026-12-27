import { useInstall } from '../hooks/useInstall'

/** Thẻ trong trang Nhắc việc. Đã cài, hoặc máy tính không cài được thì ẩn. */
export function InstallApp({ onInstall }: { onInstall: () => void }) {
  const { available, oneTap } = useInstall()
  if (!available) return null

  return (
    <div className="card setting">
      <div>
        <h2>Thêm BusyBamboo vào màn hình chính</h2>
        <p className="hint">Bấm biểu tượng là mở app, không cần vào trình duyệt.</p>
      </div>
      <button className="button" onClick={onInstall}>
        {oneTap ? 'Cài app' : 'Xem cách thêm'}
      </button>
    </div>
  )
}
