import { WEEK_ORDER, weekdayName, weekdayShort } from '../lib/date'

interface Props {
  legend: string
  value: number[]
  onChange: (days: number[]) => void
}

/** Bảy nút chọn các thứ trong tuần, bật tắt từng thứ. */
export function WeekdayField({ legend, value, onChange }: Props) {
  return (
    <fieldset className="weekday-field">
      <legend>{legend}</legend>
      <div className="day-toggles">
        {WEEK_ORDER.map((day) => (
          <button
            key={day}
            type="button"
            className="day-toggle"
            aria-pressed={value.includes(day)}
            aria-label={weekdayName(day)}
            onClick={() =>
              onChange(value.includes(day) ? value.filter((item) => item !== day) : [...value, day])
            }
          >
            {weekdayShort(day)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
