import { isSameMonth } from 'date-fns'
import { dropOnDate } from '../lib/drag'
import { monthGrid, toKey, WEEK_ORDER, weekdayShort } from '../lib/date'
import type { DateKey, Task } from '../types'

interface Props {
  month: Date
  selected: DateKey
  today: DateKey
  /** Việc chưa xong theo ngày, để chấm dưới những ngày còn việc. */
  openByDate?: Map<DateKey, Task[]>
  onSelect: (date: DateKey) => void
  /** Có thì mỗi ngày nhận được việc kéo thả vào. */
  onMoveTask?: (taskId: string, date: DateKey) => void
}

/** Lịch tháng gọn: vòng đặc là ngày đang chọn, vòng viền là hôm nay. */
export function CalendarGrid({ month, selected, today, openByDate, onSelect, onMoveTask }: Props) {
  return (
    <div className="calendar">
      {WEEK_ORDER.map((day) => (
        <span key={day} className="calendar-weekday">
          {weekdayShort(day)}
        </span>
      ))}
      {monthGrid(month).map((day) => {
        const key = toKey(day)
        const openCount = openByDate?.get(key)?.length ?? 0
        const label = `Ngày ${day.getDate()} tháng ${day.getMonth() + 1}`

        return (
          <button
            key={key}
            type="button"
            className="calendar-day"
            data-outside={!isSameMonth(day, month)}
            data-open={openCount > 0}
            aria-pressed={key === selected}
            aria-current={key === today ? 'date' : undefined}
            aria-label={openCount > 0 ? `${label}, ${openCount} việc chưa xong` : label}
            onClick={() => onSelect(key)}
            {...(onMoveTask && dropOnDate(key, onMoveTask))}
          >
            <span>{day.getDate()}</span>
          </button>
        )
      })}
    </div>
  )
}
