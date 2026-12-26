import { useId } from 'react'
import type { Push } from '../hooks/usePush'
import {
  describeBlocked,
  getPushSupport,
  isPushBlocked,
  PUSH_UNSUPPORTED,
  pushErrorMessage,
} from '../lib/push'

export function DeviceReminders({ push: { query, toggle, test } }: { push: Push }) {
  const hintId = useId()
  const support = getPushSupport()
  const supported = support === 'supported'
  const blocked = supported && isPushBlocked()
  const enabled = query.data ?? false
  const error = toggle.error ?? test.error ?? query.error

  const describe = () => {
    if (!supported) return PUSH_UNSUPPORTED[support]
    if (blocked) return describeBlocked()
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
            {pushErrorMessage(error)}
          </p>
        </div>
      )}
    </div>
  )
}
