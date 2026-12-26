import { useId } from 'react'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse } from '../lib/courses'
import { formatDashed, formatFullDay, fromKey, shiftDays, weekdayName } from '../lib/date'
import { dragTask, dropOnDate } from '../lib/drag'
import { findLabel } from '../lib/labels'
import { getUpcoming, groupByDate } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { LabelDot } from './LabelDot'

const MAX_PER_DAY = 3

interface Props {
  tasks: Task[]
  /** Ngày đang xem. */
  date: DateKey
  today: DateKey
  /** Không có việc nào thì ẩn cả mục, ở điện thoại. */
  hideEmpty: boolean
  onOpenDay: (date: DateKey) => void
  onMoveTask: (taskId: string, date: DateKey) => void
}

export function UpcomingTasks({ tasks, date, today, hideEmpty, onOpenDay, onMoveTask }: Props) {
  const headingId = useId()
  const { labels, courses } = useWorkspace()
  // Việc của ngày đang xem đã có trong danh sách. Xem ngày cũ thì vẫn tính từ hôm nay.
  const from = date > today ? date : today
  const range = from === today ? '7 ngày tới' : '7 ngày sau đó'
  // Việc hằng ngày ngày nào cũng có, liệt kê bảy lần thì che mất việc đáng chú ý.
  const upcoming = getUpcoming(tasks, from).filter((task) => task.repeat !== 'daily')
  const days = [...groupByDate(upcoming)]
  const tomorrow = shiftDays(today, 1)

  if (hideEmpty && days.length === 0) return null

  return (
    <section className="card upcoming" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId}>Sắp tới</h2>
        <p>{range}</p>
      </div>
      {days.length === 0 && <p className="empty">Chưa có việc nào trong {range}</p>}
      {days.map(([day, dayTasks]) => (
        <div key={day} className="upcoming-day" {...dropOnDate(day, onMoveTask)}>
          <button
            className="text-button upcoming-date"
            aria-label={`Mở ${day === tomorrow ? 'Ngày mai' : formatFullDay(day)}`}
            onClick={() => onOpenDay(day)}
          >
            {day === tomorrow ? (
              'Ngày mai'
            ) : (
              <>
                {weekdayName(fromKey(day).getDay())}
                <span>{formatDashed(day)}</span>
              </>
            )}
          </button>
          <ul>
            {dayTasks.slice(0, MAX_PER_DAY).map((task) => {
              const label = findCourse(courses, task.courseId) ?? findLabel(labels, task.label)
              return (
                <li key={task.id} {...dragTask(task)}>
                  <span className="upcoming-title" title={task.title}>
                    {task.title}
                  </span>
                  {label && <LabelDot color={label.color} />}
                  <time>{task.time ?? 'Cả ngày'}</time>
                </li>
              )
            })}
          </ul>
          {dayTasks.length > MAX_PER_DAY && (
            <p className="hint">{dayTasks.length - MAX_PER_DAY} việc khác</p>
          )}
        </div>
      ))}
    </section>
  )
}
