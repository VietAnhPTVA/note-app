import { useId, useRef } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import { formatCountdown, formatDay } from '../lib/date'
import { groupByDate } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { TaskItem } from './TaskItem'

interface Props {
  title: string
  tasks: Task[]
  emptyText: string
  addLabel: string
  today: DateKey
  actions: TaskActions
  onAdd: () => void
  onOpenDay: (date: DateKey) => void
  onRemove: (task: Task) => void
}

/** Lịch thi hoặc deadline, gom theo ngày và đếm ngược tới từng ngày. */
export function StudyTasks({
  title,
  tasks,
  emptyText,
  addLabel,
  today,
  actions,
  onAdd,
  onOpenDay,
  onRemove,
}: Props) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)

  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>
          {title}
        </h2>
        <button className="button" onClick={onAdd}>
          {addLabel}
        </button>
      </div>
      {tasks.length === 0 && <p className="empty">{emptyText}</p>}
      {[...groupByDate(tasks)].map(([date, dayTasks]) => (
        <div key={date} className="study-day">
          <div className="study-date">
            <button
              className="text-button"
              aria-label={`Mở ${formatDay(date)}`}
              onClick={() => onOpenDay(date)}
            >
              {formatDay(date)}
            </button>
            <span data-late={date < today}>{formatCountdown(date, today)}</span>
          </div>
          <ul className="task-list">
            {dayTasks.map((task) => (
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
        </div>
      ))}
    </section>
  )
}
