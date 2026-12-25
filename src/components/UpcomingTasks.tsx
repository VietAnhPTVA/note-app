import { useId } from 'react'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse } from '../lib/courses'
import { formatRelative } from '../lib/date'
import { dragTask, dropOnDate } from '../lib/drag'
import { findLabel } from '../lib/labels'
import { getUpcoming, groupByDate } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { LabelDot } from './LabelDot'

const MAX_PER_DAY = 3

interface Props {
  tasks: Task[]
  today: DateKey
  onOpenDay: (date: DateKey) => void
  onMoveTask: (taskId: string, date: DateKey) => void
}

export function UpcomingTasks({ tasks, today, onOpenDay, onMoveTask }: Props) {
  const headingId = useId()
  const { labels, courses } = useWorkspace()
  // Việc hằng ngày ngày nào cũng có, liệt kê bảy lần thì che mất việc đáng chú ý.
  const upcoming = getUpcoming(tasks, today).filter((task) => task.repeat !== 'daily')
  const days = [...groupByDate(upcoming)]

  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId}>Sắp tới</h2>
        <p>7 ngày tới</p>
      </div>
      {days.length === 0 && <p className="empty">Chưa có việc nào trong 7 ngày tới</p>}
      {days.map(([date, dayTasks]) => (
        <div key={date} className="upcoming-day" {...dropOnDate(date, onMoveTask)}>
          <button
            className="text-button"
            aria-label={`Mở ${formatRelative(date, today)}`}
            onClick={() => onOpenDay(date)}
          >
            {formatRelative(date, today)}
          </button>
          <ul>
            {dayTasks.slice(0, MAX_PER_DAY).map((task) => {
              const label = findCourse(courses, task.courseId) ?? findLabel(labels, task.label)
              return (
                <li key={task.id} {...dragTask(task)}>
                  <time>{task.time ?? 'Cả ngày'}</time>
                  <span className="truncate" title={task.title}>
                    {task.title}
                  </span>
                  {label && <LabelDot color={label.color} />}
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
