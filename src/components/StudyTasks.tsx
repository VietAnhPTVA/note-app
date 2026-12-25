import { useId, useRef } from 'react'
import type { TaskActions } from '../hooks/useTasks'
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
  onRemove: (task: Task) => void
}

/** Lịch thi hoặc deadline, ngày gần nhất nằm trên. */
export function StudyTasks({
  title,
  tasks,
  emptyText,
  addLabel,
  today,
  actions,
  onAdd,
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
      <ul className="study-list">
        {tasks.map((task) => (
          <TaskItem
            key={task.id}
            study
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
    </section>
  )
}
