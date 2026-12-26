import type { Push } from '../hooks/usePush'
import {
  describeBlocked,
  getPushSupport,
  isPushBlocked,
  PUSH_UNSUPPORTED,
  pushErrorMessage,
} from '../lib/push'

interface Props {
  push: Push
  onEnabled: () => void
}

/** Máy chưa bật thông báo thì mời bật, hoặc cho biết vì sao chưa bật được. Bật rồi thì không hiện. */
export function PomodoroNotice({ push: { query, toggle }, onEnabled }: Props) {
  const support = getPushSupport()
  if (query.isPending || query.data) return null

  const canEnable = support === 'supported' && !isPushBlocked()
  const describe = () => {
    if (support !== 'supported') return PUSH_UNSUPPORTED[support]
    if (isPushBlocked()) return describeBlocked()
    return 'Bật thông báo để được báo hết giờ cả khi khóa màn hình hoặc đã đóng app. Máy này cũng sẽ nhận các lời nhắc việc.'
  }

  return (
    <div className="card notice">
      <p>{describe()}</p>
      {canEnable && (
        <button
          className="button"
          disabled={toggle.isPending}
          onClick={() => toggle.mutate(true, { onSuccess: (enabled) => enabled && onEnabled() })}
        >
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
