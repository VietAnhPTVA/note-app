import { useId } from 'react'
import type { Push } from '../hooks/usePush'
import { ApiError } from '../lib/api'
import { getPushSupport, type PushSupport } from '../lib/push'

const UNSUPPORTED: Record<Exclude<PushSupport, 'supported'>, string> = {
  insecure:
    'Trình duyệt chỉ cho bật khi mở app bằng https hoặc localhost. App vẫn nhắc ngay trên trang khi đang mở.',
  'needs-install':
    'Trên iPhone, iPad cần cài app trước: bấm nút Chia sẻ, chọn “Thêm vào MH chính”, rồi mở BusyBamboo từ màn hình chính và bật ở đây. Cần iOS 16.4 trở lên.',
  unsupported: 'Trình duyệt này không hỗ trợ. App vẫn nhắc ngay trên trang khi đang mở.',
}

/** Lỗi từ máy chủ đã có câu tiếng Việt, lỗi của trình duyệt thì không. */
const errorMessage = (error: Error) =>
  error instanceof ApiError
    ? `${error.message}.`
    : 'Trình duyệt chưa đăng ký được với dịch vụ thông báo. Kiểm tra mạng rồi thử lại.'

export function DeviceReminders({ push: { query, toggle, test } }: { push: Push }) {
  const hintId = useId()
  const support = getPushSupport()
  const supported = support === 'supported'
  const blocked = supported && Notification.permission === 'denied'
  const enabled = query.data ?? false
  const error = toggle.error ?? test.error ?? query.error

  const describe = () => {
    if (!supported) return UNSUPPORTED[support]
    if (blocked) {
      return 'Bạn đang chặn thông báo của BusyBamboo. Mở phần quyền của trang cạnh thanh địa chỉ, cho phép thông báo rồi tải lại trang.'
    }
    return 'Bật riêng trên từng máy. Tên việc hiện trong thông báo, kể cả trên màn hình khóa.'
  }

  return (
    <div className="card">
      <label className="setting">
        <span>
          <strong>Nhắc trên thiết bị này khi đã đóng app</strong>
          <span className="hint" id={hintId}>
            {describe()}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          aria-label="Nhắc trên thiết bị này khi đã đóng app"
          aria-describedby={hintId}
          checked={toggle.isPending ? toggle.variables : enabled}
          disabled={!supported || blocked || query.isPending || toggle.isPending}
          onChange={(event) => {
            test.reset()
            toggle.mutate(event.target.checked)
          }}
        />
      </label>
      {enabled && (
        <div className="setting-extra">
          <button className="button" disabled={test.isPending} onClick={() => test.mutate()}>
            Gửi thử thông báo
          </button>
          {test.isSuccess && (
            <p className="hint" role="status">
              Đã gửi. Không thấy gì thì kiểm tra cài đặt thông báo của máy và chế độ Không làm phiền.
            </p>
          )}
        </div>
      )}
      {error && (
        <div className="setting-extra">
          <p className="form-error" role="alert">
            {errorMessage(error)}
          </p>
        </div>
      )}
    </div>
  )
}
