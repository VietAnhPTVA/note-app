import { Bell, BellOff, Share, Smartphone } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import type { Push } from '../hooks/usePush'
import { formatRelative } from '../lib/date'
import { isIos } from '../lib/install'
import { getBlockedSteps, getPushSupport, isPushBlocked, pushErrorMessage } from '../lib/push'
import { recordInvite } from '../lib/push-invite'
import { LEAD_NAMES } from '../lib/reminders'
import type { LeadMinutes } from '../../shared/reminders'
import type { DateKey, Task } from '../types'

interface Props {
  /** Việc có giờ mà người dùng sẽ lỡ nếu không bật. */
  task: Task
  today: DateKey
  leadMinutes: LeadMinutes
  push: Push
  onEnabled: () => void
  onClose: () => void
}

/** Mời bật thông báo khi đã có việc đặt giờ. Máy chưa bật được thì chỉ cách làm cho được. */
export function PushInvite({ task, today, leadMinutes, push, onEnabled, onClose }: Props) {
  const titleId = useId()
  const recorded = useRef(false)
  useEffect(() => {
    if (recorded.current) return
    recorded.current = true
    recordInvite()
  }, [])

  const support = getPushSupport()
  const canEnable = support === 'supported' && !isPushBlocked()
  const when = `${task.time} ${formatRelative(task.date, today).toLowerCase()}`
  const name = <strong>“{task.title}”</strong>

  const describe = (): { icon: ReactNode; title: string; body: ReactNode } => {
    if (support === 'needs-install') {
      return {
        icon: <Smartphone />,
        title: 'Thêm app vào màn hình chính để được nhắc',
        body: (
          <>
            <p>
              iPhone và iPad chỉ cho app nằm trên màn hình chính gửi thông báo. Làm ba bước này để
              được nhắc {name} lúc {when}.
            </p>
            <ol className="invite-steps">
              <li>
                <span>
                  Bấm nút <strong>Chia sẻ</strong> <Share aria-hidden /> của trình duyệt. Không thấy
                  thì bấm nút ba chấm trước.
                </span>
              </li>
              <li>
                <span>
                  Kéo xuống, chọn <strong>Thêm vào Màn hình chính</strong>, rồi bấm{' '}
                  <strong>Thêm</strong>.
                </span>
              </li>
              <li>
                <span>
                  Mở BusyBamboo từ màn hình chính, đăng nhập rồi bấm <strong>Bật thông báo</strong>.
                </span>
              </li>
            </ol>
            <p className="hint">
              Đang mở trong Zalo hay Messenger thì mở trang này bằng Safari trước.
            </p>
          </>
        ),
      }
    }
    if (support !== 'supported') {
      return {
        icon: <BellOff />,
        title: 'Trình duyệt này không nhận được thông báo',
        body: (
          <p>
            {isIos()
              ? 'Cập nhật máy lên iOS 16.4 trở lên'
              : 'Mở BusyBamboo bằng Chrome, Edge hoặc Firefox'}{' '}
            để được nhắc {name} lúc {when}.
          </p>
        ),
      }
    }
    if (!canEnable) {
      return {
        icon: <BellOff />,
        title: 'Thông báo đang bị chặn',
        body: (
          <>
            <p>
              Máy này sẽ không nhắc được {name} lúc {when}. Muốn được nhắc thì mở lại như sau:
            </p>
            <ol className="invite-steps">
              {getBlockedSteps().map((step) => (
                <li key={step}>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </>
        ),
      }
    }
    return {
      icon: <Bell />,
      title: 'Bật thông báo để được nhắc',
      body: (
        <>
          <p>
            Bạn có {name} lúc {when}. Bật thông báo thì máy này sẽ báo{' '}
            {LEAD_NAMES[leadMinutes].toLowerCase()}, kể cả khi đã đóng app.
          </p>
          <p className="hint">
            Trình duyệt có hỏi thì bạn chọn “Cho phép”. Muốn đổi hoặc tắt thì vào Cài đặt, Nhắc việc.
          </p>
        </>
      ),
    }
  }
  const { icon, title, body } = describe()

  return (
    <dialog
      className="dialog reminder-dialog push-invite"
      aria-labelledby={titleId}
      ref={(element) => {
        if (!element || element.open) return
        element.showModal()
        element.querySelector<HTMLButtonElement>('.button-primary')?.focus({ preventScroll: true })
      }}
      onClose={onClose}
    >
      <div className="stack">
        <div className="invite-icon">{icon}</div>
        <h2 id={titleId}>{title}</h2>
        {body}
        {push.toggle.error && (
          <p className="form-error" role="alert">
            {pushErrorMessage(push.toggle.error)}
          </p>
        )}
        {canEnable ? (
          <div className="sheet-buttons">
            <button className="button" onClick={onClose}>
              Để sau
            </button>
            <button
              className="button button-primary"
              disabled={push.toggle.isPending}
              onClick={() =>
                push.toggle.mutate(true, { onSuccess: (enabled) => enabled && onEnabled() })
              }
            >
              Bật thông báo
            </button>
          </div>
        ) : (
          <button className="button button-primary" onClick={onClose}>
            Đã hiểu
          </button>
        )}
      </div>
    </dialog>
  )
}
