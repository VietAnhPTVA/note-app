import { Plus, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import type { Push } from '../hooks/usePush'
import type { Preferences } from '../hooks/useReminderPreferences'
import type { ReminderActions } from '../hooks/useReminderSlots'
import { WEEK_ORDER, weekdayName, weekdayShort } from '../lib/date'
import type { ReminderSlot } from '../types'
import { DeviceReminders } from './DeviceReminders'
import { InstallApp } from './InstallApp'
import { ReviewReminder } from './ReviewReminder'
import { TaskReminders } from './TaskReminders'
import { TimeField } from './TimeField'

function describeDays(days: number[]) {
  if (days.length === 7) return 'Mỗi ngày'
  return WEEK_ORDER.filter((day) => days.includes(day))
    .map(weekdayShort)
    .join(', ')
}

interface Props {
  slots: ReminderSlot[]
  actions: ReminderActions
  preferences: Preferences
  push: Push
  onInstall: () => void
}

export function ReminderSettings({ slots, actions, preferences, push, onInstall }: Props) {
  const timeId = useId()
  const [time, setTime] = useState('20:00')
  const [days, setDays] = useState(WEEK_ORDER)

  const toggleDay = (day: number) =>
    setDays((current) =>
      current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
    )

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    actions.add({ time, days })
  }

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Nhắc việc</h1>
          <p>App báo khi việc sắp đến giờ, và nhắc việc chưa xong vào khung giờ bạn chọn.</p>
        </div>
      </header>
      <div className="columns columns-end">
        <div className="stack">
          <TaskReminders preferences={preferences} />
          <ReviewReminder preferences={preferences} />
          <DeviceReminders push={push} />
          <InstallApp onInstall={onInstall} />
        </div>
        <div className="stack">
          <form className="card slot-form" onSubmit={handleSubmit}>
            <div className="slot-intro">
              <h2>Nhắc việc chưa xong</h2>
              <p className="hint">Mỗi khung giờ gửi một thông báo gồm việc hôm nay và việc quá hạn.</p>
            </div>
            <div>
              <label htmlFor={timeId}>Giờ nhắc</label>
              <TimeField id={timeId} value={time} onChange={setTime} required />
            </div>
            <fieldset>
              <legend>Lặp lại vào</legend>
              <div className="day-toggles">
                {WEEK_ORDER.map((day) => (
                  <button
                    key={day}
                    type="button"
                    className="day-toggle"
                    aria-pressed={days.includes(day)}
                    aria-label={weekdayName(day)}
                    onClick={() => toggleDay(day)}
                  >
                    {weekdayShort(day)}
                  </button>
                ))}
              </div>
            </fieldset>
            <button className="button button-primary" disabled={days.length === 0}>
              <Plus />
              Thêm khung giờ
            </button>
          </form>

          <section className="card">
            <h2>Khung giờ của bạn</h2>
            {slots.length > 0 ? (
              <ul className="slot-list">
                {slots.map((slot) => (
                  <li key={slot.id} data-enabled={slot.enabled}>
                    <label>
                      <input
                        type="checkbox"
                        role="switch"
                        className="switch"
                        checked={slot.enabled}
                        onChange={(event) => actions.setEnabled(slot.id, event.target.checked)}
                      />
                      <strong>{slot.time}</strong>
                      <span>{describeDays(slot.days)}</span>
                    </label>
                    <button
                      className="icon-button icon-button-danger"
                      onClick={() => actions.remove(slot.id)}
                      aria-label={`Xóa khung giờ ${slot.time}`}
                    >
                      <Trash2 />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">Chưa có khung giờ nào</p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
