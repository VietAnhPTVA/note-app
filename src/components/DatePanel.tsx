import { addMonths } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { formatMonth, fromKey } from '../lib/date'
import type { DateKey, Task } from '../types'
import { CalendarGrid } from './CalendarGrid'

interface Props {
  selected: DateKey
  today: DateKey
  openByDate?: Map<DateKey, Task[]>
  showLunar?: boolean
  onSelect: (date: DateKey) => void
  onMoveTask?: (taskId: string, date: DateKey) => void
}

/** Lịch chọn ngày, xem được tháng khác mà chưa đổi ngày đang chọn. */
export function DatePanel({ selected, ...gridProps }: Props) {
  const [month, setMonth] = useState(() => fromKey(selected))

  return (
    <div>
      <div className="date-panel-head">
        <strong aria-live="polite">{formatMonth(month)}</strong>
        <button
          type="button"
          className="icon-button"
          onClick={() => setMonth(addMonths(month, -1))}
          aria-label="Xem tháng trước"
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => setMonth(addMonths(month, 1))}
          aria-label="Xem tháng sau"
        >
          <ChevronRight />
        </button>
      </div>
      <CalendarGrid month={month} selected={selected} {...gridProps} />
    </div>
  )
}
