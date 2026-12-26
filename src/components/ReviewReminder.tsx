import { useId } from 'react'
import { DEFAULT_REVIEW_TIME } from '../../shared/reminders'
import type { Preferences } from '../hooks/useReminderPreferences'
import { TimeField } from './TimeField'

/** Giờ mời dọn việc cuối ngày, vừa hiện thẻ ở trang Ngày vừa gửi thông báo. */
export function ReviewReminder({ preferences: { value, update } }: { preferences: Preferences }) {
  const hintId = useId()
  const timeId = useId()
  const { reviewTime } = value

  return (
    <div className="card">
      <div className="setting">
        <div>
          <h2>Dọn việc cuối ngày</h2>
          <p className="hint" id={hintId}>
            Mỗi tối nhắc một lần nếu còn việc chưa xong, để bạn chọn làm mai, dời hay bỏ.
          </p>
        </div>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          aria-label="Dọn việc cuối ngày"
          aria-describedby={hintId}
          checked={reviewTime !== null}
          onChange={(event) =>
            update({ reviewTime: event.target.checked ? DEFAULT_REVIEW_TIME : null })
          }
        />
      </div>
      {reviewTime !== null && (
        <div className="setting-extra">
          <label htmlFor={timeId}>Giờ dọn việc</label>
          <TimeField
            id={timeId}
            value={reviewTime}
            // Ô trống là đang gõ dở, chưa phải tắt.
            onChange={(time) => time && update({ reviewTime: time })}
          />
        </div>
      )}
    </div>
  )
}
