import { useId, useRef, type CSSProperties } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import { getLessonHours } from '../lib/courses'
import { getHours, toHour } from '../lib/tasks'
import type { DateKey, Lesson, Task, TimeKey } from '../types'
import { LessonList } from './LessonList'
import { TaskItem } from './TaskItem'

interface Props {
  title?: string
  /** Việc có giờ của ngày đang xem. */
  tasks: Task[]
  lessons: Lesson[]
  today: DateKey
  /** Thời điểm hiện tại nếu đang xem hôm nay, để vẽ vạch "bây giờ". */
  now: Date | null
  actions: TaskActions
  onRemove: (task: Task) => void
  onMoveTask?: (taskId: string, date: DateKey) => void
  onStart?: (task: Task) => void
  onPickTime: (time: TimeKey) => void
  onOpenCourse: (courseId: string) => void
}

/** Buổi học và việc có giờ của một ngày, đặt trên trục giờ. */
export function Timeline({
  title = 'Lịch trong ngày',
  tasks,
  lessons,
  today,
  now,
  actions,
  onRemove,
  onMoveTask,
  onStart,
  onPickTime,
  onOpenCourse,
}: Props) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const byHour = Map.groupBy(
    tasks.toSorted((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
    (task) => Number(task.time?.slice(0, 2)),
  )

  return (
    <section className="card timeline-card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>
          {title}
        </h2>
      </div>
      {tasks.length + lessons.length === 0 && <p className="timeline-empty hint">Chưa có việc nào đặt giờ</p>}
      <div className="timeline">
        {getHours(tasks, lessons.flatMap(getLessonHours), now).map((hour) => {
          const time = `${String(hour).padStart(2, '0')}:00`
          const hourTasks = byHour.get(hour) ?? []
          const hourLessons = lessons.filter(({ session }) => toHour(session.start) === hour)
          const isEmpty = hourTasks.length + hourLessons.length === 0
          const isNow = now?.getHours() === hour

          return (
            <div key={hour} className="timeline-hour" data-empty={isEmpty}>
              <span className="timeline-label">{time}</span>
              <div className="timeline-slot">
                <LessonList lessons={hourLessons} onOpenCourse={onOpenCourse} />
                {hourTasks.length > 0 && (
                  <ul className="task-list">
                    {hourTasks.map((task) => (
                      <TaskItem
                        key={task.id}
                        task={task}
                        today={today}
                        actions={actions}
                        onMoveTask={onMoveTask}
                        onStart={onStart}
                        onRemove={(removed) => {
                          onRemove(removed)
                          headingRef.current?.focus()
                        }}
                      />
                    ))}
                  </ul>
                )}
                {isEmpty && (
                  <button
                    className="timeline-add"
                    aria-label={`Thêm việc lúc ${time}`}
                    onClick={() => onPickTime(time)}
                  >
                    Thêm việc
                  </button>
                )}
                {isNow && (
                  <span
                    className="timeline-now"
                    style={{ '--minute': now.getMinutes() } as CSSProperties}
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
