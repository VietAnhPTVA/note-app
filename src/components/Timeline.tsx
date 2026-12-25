import { useId, useRef, type CSSProperties } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import type { DateKey, Task, TimeKey } from '../types'
import { TaskItem } from './TaskItem'

const FIRST_HOUR = 6
const LAST_HOUR = 22

interface Props {
  /** Việc có giờ của ngày đang xem. */
  tasks: Task[]
  today: DateKey
  /** Thời điểm hiện tại nếu đang xem hôm nay, để vẽ vạch "bây giờ". */
  now: Date | null
  actions: TaskActions
  onRemove: (task: Task) => void
  onPickTime: (time: TimeKey) => void
}

/** Việc có giờ trên trục giờ. Trục mặc định 6 đến 22 giờ, tự nới ra khi có việc nằm ngoài. */
export function Timeline({ tasks, today, now, actions, onRemove, onPickTime }: Props) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const byHour = Map.groupBy(
    tasks.toSorted((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
    (task) => Number(task.time?.slice(0, 2)),
  )
  const hours = [...byHour.keys(), ...(now ? [now.getHours()] : [])]
  const first = Math.min(FIRST_HOUR, ...hours)
  const last = Math.max(LAST_HOUR, ...hours)

  return (
    <section className="card timeline-card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>
          Lịch trong ngày
        </h2>
      </div>
      {tasks.length === 0 && <p className="timeline-empty hint">Chưa có việc nào đặt giờ</p>}
      <div className="timeline">
        {Array.from({ length: last - first + 1 }, (_, index) => {
          const hour = first + index
          const time = `${String(hour).padStart(2, '0')}:00`
          const hourTasks = byHour.get(hour) ?? []
          const isNow = now?.getHours() === hour

          return (
            <div key={hour} className="timeline-hour" data-empty={hourTasks.length === 0}>
              <span className="timeline-label">{time}</span>
              <div className="timeline-slot">
                {hourTasks.length > 0 ? (
                  <ul className="task-list">
                    {hourTasks.map((task) => (
                      <TaskItem
                        key={task.id}
                        task={task}
                        today={today}
                        actions={actions}
                        onRemove={(removed) => {
                          onRemove(removed)
                          headingRef.current?.focus()
                        }}
                      />
                    ))}
                  </ul>
                ) : (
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
