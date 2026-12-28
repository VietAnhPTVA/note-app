import { useId, useState, type FormEvent } from 'react'
import { DAY_BEFORE_TIME, LEAD_MINUTES } from '../../shared/reminders'
import type { Preferences } from '../hooks/useReminderPreferences'
import {
  CUSTOM_LEAD,
  CUSTOM_LEAD_OPTION,
  DEFAULT_CUSTOM_LEAD,
  formatLead,
  isCustomLead,
} from '../lib/reminders'
import { capitalize } from '../lib/text'
import { CustomLeadField } from './CustomLeadField'
import { SelectField } from './SelectField'

const OFF = 'off'
const LEAD_OPTIONS = [
  ...LEAD_MINUTES.map((minutes) => ({ value: String(minutes), label: capitalize(formatLead(minutes)) })),
  CUSTOM_LEAD_OPTION,
  { value: OFF, label: 'Không báo' },
]

/** Báo theo giờ của từng việc, khác với khung giờ nhắc tổng hợp. */
export function TaskReminders({ preferences: { value, update } }: { preferences: Preferences }) {
  const hintId = useId()
  const { leadMinutes } = value
  /** Mức đang nhập, chỉ lưu khi bấm Lưu để không nhắc theo số đang gõ dở. */
  const [draft, setDraft] = useState<number | null>(null)
  const custom = draft ?? (isCustomLead(leadMinutes) ? leadMinutes : null)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    update({ leadMinutes: custom })
    setDraft(null)
  }

  return (
    <div className="card">
      <div className="setting">
        <div>
          <h2>Báo theo giờ mặc định</h2>
          <p className="hint">Dùng cho việc không chọn giờ nhắc riêng.</p>
        </div>
        <SelectField
          label="Báo theo giờ mặc định"
          value={custom !== null ? CUSTOM_LEAD : leadMinutes === null ? OFF : String(leadMinutes)}
          text={custom !== null && draft === null ? capitalize(formatLead(custom)) : undefined}
          options={LEAD_OPTIONS}
          onChange={(next) => {
            if (next === CUSTOM_LEAD) return setDraft(custom ?? (leadMinutes || DEFAULT_CUSTOM_LEAD))
            setDraft(null)
            update({ leadMinutes: next === OFF ? null : Number(next) })
          }}
        />
      </div>
      {custom !== null && (
        <form className="lead-form" onSubmit={handleSubmit}>
          <CustomLeadField value={custom} onChange={setDraft} />
          <button className="button button-primary" disabled={custom === leadMinutes}>
            Lưu
          </button>
        </form>
      )}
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
