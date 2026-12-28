import { useId } from 'react'
import { DAY_BEFORE_TIME, LEAD_MINUTES } from '../../shared/reminders'
import type { Preferences } from '../hooks/useReminderPreferences'
import { LEAD_NAMES } from '../lib/reminders'
import { SelectField } from './SelectField'

const OFF = 'off'
const LEAD_OPTIONS = [
  ...LEAD_MINUTES.map((minutes) => ({ value: String(minutes), label: LEAD_NAMES[minutes] })),
  { value: OFF, label: 'Không báo' },
]

/** Báo theo giờ của từng việc, khác với khung giờ nhắc tổng hợp. */
export function TaskReminders({ preferences: { value, update } }: { preferences: Preferences }) {
  const hintId = useId()

  return (
    <div className="card">
      <div className="setting">
        <div>
          <h2>Báo khi việc sắp đến giờ</h2>
          <p className="hint">Cho việc có đặt giờ mà bạn không chọn mức nhắc riêng.</p>
        </div>
        <SelectField
          label="Báo khi việc sắp đến giờ"
          value={value.leadMinutes === null ? OFF : String(value.leadMinutes)}
          options={LEAD_OPTIONS}
          onChange={(next) =>
            update({ leadMinutes: LEAD_MINUTES.find((minutes) => String(minutes) === next) ?? null })
          }
        />
      </div>
      <label className="setting setting-next">
        <span>
          <strong>Báo trước 1 ngày cho lịch thi và deadline</strong>
          <span className="hint" id={hintId}>
            Lúc {DAY_BEFORE_TIME} sáng hôm trước.
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          aria-label="Báo trước 1 ngày cho lịch thi và deadline"
          aria-describedby={hintId}
          checked={value.dayBefore}
          onChange={(event) => update({ dayBefore: event.target.checked })}
        />
      </label>
    </div>
  )
}
