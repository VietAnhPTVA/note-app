import { useId, useRef, type ReactNode } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import type { DateKey, Task } from '../types'
import { TaskItem } from './TaskItem'

interface Props {
  title: string
  tasks: Task[]
  emptyText?: string
  today: DateKey
  actions: TaskActions
  onRemove: (task: Task) => void
  /** Nội dung bên phải tiêu đề: số đếm hoặc nút. */
  aside?: ReactNode
}

export function TaskList({
  title,
  tasks,
  emptyText = 'Chưa có việc nào trong ngày này',
  today,
  actions,
  onRemove,
  aside,
}: Props) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)

  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>
          {title}
        </h2>
        {aside}
      </div>
      {tasks.length > 0 ? (
        <ul className="task-list">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              today={today}
              actions={actions}
              onRemove={(removed) => {
                onRemove(removed)
                // Nút vừa bấm biến mất cùng dòng, nên đưa focus về tiêu đề thay vì rơi về body.
                headingRef.current?.focus()
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="empty">{emptyText}</p>
      )}
    </section>
  )
}
