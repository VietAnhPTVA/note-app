import { isSameMonth } from 'date-fns'
import { dropOnDate } from '../lib/drag'
import { monthGrid, toKey, WEEK_ORDER, weekdayShort } from '../lib/date'
import { formatLunar, formatLunarShort, isLunarMain, toLunar } from '../lib/lunar'
import type { DateKey, Task } from '../types'

interface Props {
  month: Date
  selected: DateKey
  today: DateKey
  /** Việc chưa xong theo ngày, để chấm dưới những ngày còn việc. */
  openByDate?: Map<DateKey, Task[]>
  /** Ghi mùng 1 và rằm dưới ngày dương. Ngày nào cũng ghi thì thành hai hàng số khó phân biệt. */
  showLunar?: boolean
  onSelect: (date: DateKey) => void
  /** Có thì mỗi ngày nhận được việc kéo thả vào. */
  onMoveTask?: (taskId: string, date: DateKey) => void
}

/** Lịch tháng gọn: vòng đặc là ngày đang chọn, vòng viền là hôm nay. */
export function CalendarGrid({
  month,
  selected,
  today,
  openByDate,
  showLunar,
  onSelect,
  onMoveTask,
}: Props) {
  return (
    <div className="calendar" data-lunar={showLunar}>
      {WEEK_ORDER.map((day) => (
        <span key={day} className="calendar-weekday">
          {weekdayShort(day)}
        </span>
      ))}
      {monthGrid(month).map((day) => {
        const key = toKey(day)
        const openCount = openByDate?.get(key)?.length ?? 0
        const lunar = showLunar ? toLunar(key) : null
        const label = [
          `Ngày ${day.getDate()} tháng ${day.getMonth() + 1}`,
          lunar && `âm lịch ${formatLunar(lunar)}`,
          openCount > 0 && `${openCount} việc chưa xong`,
        ]
          .filter(Boolean)
          .join(', ')

        return (
          <button
            key={key}
            type="button"
            className="calendar-day"
            data-outside={!isSameMonth(day, month)}
            data-open={openCount > 0}
            aria-pressed={key === selected}
            aria-current={key === today ? 'date' : undefined}
            aria-label={label}
            onClick={() => onSelect(key)}
            {...(onMoveTask && dropOnDate(key, onMoveTask))}
          >
            <span>{day.getDate()}</span>
            {lunar && isLunarMain(lunar) && (
              <small className="lunar" data-main>
                {lunar.day === 15 ? 'Rằm' : formatLunarShort(lunar)}
              </small>
            )}
          </button>
        )
      })}
    </div>
  )
}
