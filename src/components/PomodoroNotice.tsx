import type { Push } from '../hooks/usePush'
import {
  describeBlocked,
  getPushSupport,
  isPushBlocked,
  PUSH_UNSUPPORTED,
  pushErrorMessage,
} from '../lib/push'

/** Cho biết hết giờ có báo khi khóa máy không, và bật được ngay tại chỗ. */
export function PomodoroNotice({ push: { query, toggle } }: { push: Push }) {
  const support = getPushSupport()
  if (query.isPending) return null

  const canEnable = support === 'supported' && !isPushBlocked() && !query.data
  const describe = () => {
    if (support !== 'supported') return PUSH_UNSUPPORTED[support]
    if (isPushBlocked()) return describeBlocked()
    if (query.data) return 'Hết giờ máy này sẽ có thông báo, kể cả khi khóa màn hình hoặc đã đóng app.'
    return 'Bật thông báo để được báo hết giờ cả khi khóa màn hình hoặc đã đóng app. Máy này cũng sẽ nhận các lời nhắc việc.'
  }

  return (
    <div className="card notice">
      <p>{describe()}</p>
      {canEnable && (
        <button className="button" disabled={toggle.isPending} onClick={() => toggle.mutate(true)}>
          Bật thông báo
        </button>
      )}
      {toggle.error && (
        <p className="form-error" role="alert">
          {pushErrorMessage(toggle.error)}
        </p>
      )}
    </div>
  )
}
