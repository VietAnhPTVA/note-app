import { getOverdue, getUpcoming, sortTasks } from '../lib/tasks'
import { formatRelative, toTime } from '../lib/date'
import { getCallName } from '../lib/name'
import type { DateKey, Lesson, Task } from '../types'
import { useWorkspace } from '../hooks/useWorkspace'

const greet = (hour: number) =>
  hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'

interface Props {
  now: Date
  today: DateKey
  tasks: Task[]
  /** Buổi học hôm nay, không gồm buổi được nghỉ. */
  lessons: Lesson[]
  onOpenDay: (date: DateKey) => void
}

/** Tình hình hôm nay, luôn tính theo hôm nay dù đang xem ngày khác. */
export function DayOverview({ now, today, tasks, lessons, onOpenDay }: Props) {
  const { user } = useWorkspace()
  const todayTasks = tasks.filter((task) => task.date === today)
  const done = todayTasks.filter((task) => task.done).length
  const overdue = getOverdue(tasks, today).length
  const open = sortTasks(todayTasks.filter((task) => !task.done))
  // Việc có giờ sắp tới, rồi việc hôm nay không đặt giờ, rồi việc của những ngày sau.
  const next =
    open.find((task) => task.time && task.time >= toTime(now)) ??
    open.find((task) => !task.time) ??
    getUpcoming(tasks, today)[0]

  const lessonText = lessons.length > 0 && `${lessons.length} buổi học`

  return (
    <section className="card overview" aria-label="Tổng quan hôm nay">
      <div className="overview-greeting">
        <strong>
          {greet(now.getHours())} {getCallName(user.name)}
        </strong>
        <p>
          {open.length > 0 || lessonText
            ? `Hôm nay bạn ${[lessonText && `có ${lessonText}`, open.length > 0 && `còn ${open.length} việc`]
                .filter(Boolean)
                .join(', ')}.`
            : done > 0
              ? 'Bạn đã xong hết việc hôm nay.'
              : 'Hôm nay bạn chưa có việc nào.'}
        </p>
      </div>
      <div>
        <span>Đã xong hôm nay</span>
        <strong>
          {done}/{todayTasks.length}
        </strong>
        <progress
          className="progress"
          value={done}
          max={todayTasks.length || 1}
          aria-label="Tỷ lệ việc đã xong hôm nay"
        />
      </div>
      <div>
        <span>Quá hạn</span>
        <strong data-late={overdue > 0}>{overdue}</strong>
        {overdue > 0 ? (
          <button
            className="text-button"
            aria-label="Xem việc quá hạn"
            onClick={() => onOpenDay(today)}
          >
            Xem việc
          </button>
        ) : (
          <small>Không có việc nào trễ</small>
        )}
      </div>
      <div>
        <span>Việc kế tiếp</span>
        {next ? (
          <>
            <strong className="truncate" title={next.title}>
              {next.title}
            </strong>
            <button
              className="text-button"
              aria-label={`Mở ngày có việc: ${next.title}`}
              onClick={() => onOpenDay(next.date)}
            >
              {[formatRelative(next.date, today), next.time].filter(Boolean).join(', ')}
            </button>
          </>
        ) : (
          <>
            <strong>Chưa có</strong>
            <small>7 ngày tới đang trống</small>
          </>
        )}
      </div>
    </section>
  )
}
