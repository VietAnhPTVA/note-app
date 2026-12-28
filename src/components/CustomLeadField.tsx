import { useId, useState } from 'react'
import { MAX_LEAD_MINUTES } from '../../shared/reminders'
import { splitLead } from '../lib/reminders'
import { SegmentedField } from './SegmentedField'

const UNITS = [
  { value: '1', label: 'Phút' },
  { value: '60', label: 'Tiếng' },
  { value: '1440', label: 'Ngày' },
]

interface Props {
  /** Số phút báo trước. */
  value: number
  onChange: (minutes: number) => void
}

/** Tự nhập báo trước bao nhiêu phút, tiếng hoặc ngày. Số không hợp lệ thì trình duyệt chặn lúc lưu. */
export function CustomLeadField({ value, onChange }: Props) {
  const id = useId()
  const [initial] = useState(() => splitLead(value))
  const [text, setText] = useState(String(initial.amount))
  const [unit, setUnit] = useState(String(initial.unit))

  const change = (nextText: string, nextUnit: string) => {
    setText(nextText)
    setUnit(nextUnit)
    const minutes = Number(nextText) * Number(nextUnit)
    if (Number.isInteger(minutes) && minutes > 0 && minutes <= MAX_LEAD_MINUTES) onChange(minutes)
  }

  return (
    <div className="custom-lead">
      <div className="lead-amount">
        <label htmlFor={id}>Nhắc trước</label>
        <input
          id={id}
          className="input"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_LEAD_MINUTES / Number(unit)}
          value={text}
          onFocus={(event) => event.target.select()}
          onChange={(event) => change(event.target.value, unit)}
          required
        />
      </div>
      <SegmentedField
        label="Đơn vị"
        value={unit}
        options={UNITS}
        onChange={(next) => change(text, next)}
      />
    </div>
  )
}
