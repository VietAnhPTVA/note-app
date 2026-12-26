import { X } from 'lucide-react'
import { useId, useState } from 'react'
import { SNOOZE_MINUTES } from '../../shared/reminders'
import { formatRelative, shiftDays, toTime } from '../lib/date'
import { formatRemindAt, snoozeFor, snoozeUntil } from '../lib/reminders'
import type { DateKey, Task } from '../types'
import { TimeField } from './TimeField'

const SNOOZE_NAMES = { 10: '10 phút', 30: '30 phút', 60: '1 tiếng' }

interface Props {
  task: Task
  now: Date
  today: DateKey
  onDone: () => void
  onSnooze: (at: Date) => void
  onMove: (date: DateKey) => void
  /** Bỏ riêng lần này của việc lặp lại. */
  onSkip: () => void
  onClose: () => void
}

/** Mở khi bấm vào lời nhắc của một việc: làm xong, nhắc lại sau, hoặc để sang ngày khác. */
export function ReminderDialog({
  task,
  now,
  today,
  onDone,
  onSnooze,
  onMove,
  onSkip,
  onClose,
}: Props) {
  const titleId = useId()
  const timeId = useId()
  const [picking, setPicking] = useState(false)
  const [time, setTime] = useState(() => `${toTime(snoozeFor(now, 120)).slice(0, 2)}:00`)
  // Việc sau nửa đêm được báo từ tối hôm trước, lúc đó ngày của việc đã là ngày mai.
  const isTomorrow = task.date > today
  const nextDate = shiftDays(isTomorrow ? task.date : today, 1)
  const pickedAt = time ? snoozeUntil(now, time) : null

  return (
    <dialog
      className="dialog reminder-dialog"
      aria-labelledby={titleId}
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      onClose={onClose}
    >
      <div className="stack">
        <header>
          <div>
            <h2 id={titleId}>{task.title}</h2>
            <p>
              {formatRelative(task.date, today)} lúc {task.time}
            </p>
          </div>
          <button className="icon-button" aria-label="Đóng" onClick={onClose}>
            <X />
          </button>
        </header>

        <button className="button button-primary" onClick={onDone}>
          Đã xong
        </button>

        <section className="stack" aria-label="Nhắc lại sau">
          <h3>Nhắc lại sau</h3>
          <div className="snooze-options">
            {SNOOZE_MINUTES.map((minutes) => {
              const at = snoozeFor(now, minutes)
              return (
                <button className="button" key={minutes} onClick={() => onSnooze(at)}>
                  {SNOOZE_NAMES[minutes]}{' '}
                  <small>{formatRemindAt(at, today)}</small>
                </button>
              )
            })}
            <button className="button" aria-expanded={picking} onClick={() => setPicking(!picking)}>
              Chọn giờ{' '}
              <small>tự đặt giờ nhắc</small>
            </button>
          </div>
          {picking && (
            <div className="snooze-custom">
              <label htmlFor={timeId}>Giờ nhắc lại</label>
              <TimeField id={timeId} value={time} onChange={setTime} required />
              <button
                className="button button-primary"
                disabled={!pickedAt}
                onClick={() => pickedAt && onSnooze(pickedAt)}
              >
                {pickedAt ? `Nhắc lại ${formatRemindAt(pickedAt, today)}` : 'Nhắc lại'}
              </button>
            </div>
          )}
        </section>

        {/* Việc hằng ngày thì mai đã có lần mới. Dời việc nhóm thì ảnh hưởng người khác. */}
        {task.repeat === 'daily' ? (
          <button className="button" onClick={onSkip}>
            {task.date === today ? 'Bỏ qua hôm nay' : 'Bỏ qua lần này'}
          </button>
        ) : (
          !task.organizationId && (
            <button className="button" onClick={() => onMove(nextDate)}>
              {isTomorrow ? 'Để sang ngày sau' : 'Ngày mai xử lý'}, {task.time}
            </button>
          )
        )}
      </div>
    </dialog>
  )
}
