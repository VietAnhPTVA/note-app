import { ChevronDown, ChevronRight, Clock } from 'lucide-react'
import { useState } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import type { DateKey, Task } from '../types'
import { Sheet } from './Sheet'
import { TaskItem } from './TaskItem'

interface Props {
  tasks: Task[]
  today: DateKey
  actions: TaskActions
  /** Màn rộng thì mở danh sách tại chỗ, điện thoại thì mở bảng trượt. */
  isWide: boolean
  onRemove: (task: Task) => void
  onMoveToToday: (tasks: Task[]) => void
}

/** Việc quá hạn gộp một dòng, để không đẩy việc hôm nay xuống dưới. */
export function OverdueTasks({ tasks, today, actions, isWide, onRemove, onMoveToToday }: Props) {
  const [open, setOpen] = useState(false)
  const title = `${tasks.length} việc quá hạn`

  const content = (
    <>
      <ul className="task-list overdue-list">
        {tasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            today={today}
            actions={actions}
            onRemove={onRemove}
            action={
              <button
                className="button"
                aria-label={`Chuyển sang hôm nay: ${task.title}`}
                onClick={() => onMoveToToday([task])}
              >
                Hôm nay
              </button>
            }
          />
        ))}
      </ul>
      <button className="button button-primary" onClick={() => onMoveToToday(tasks)}>
        Chuyển hết sang hôm nay
      </button>
    </>
  )

  return (
    <section className="overdue" aria-label="Việc quá hạn">
      <button className="overdue-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Clock />
        {title}
        <span>
          {open && isWide ? 'Thu gọn' : 'Xem'}
          {isWide ? <ChevronDown /> : <ChevronRight />}
        </span>
      </button>
      {open &&
        (isWide ? (
          <div className="overdue-body">{content}</div>
        ) : (
          <Sheet title={title} onClose={() => setOpen(false)}>
            {content}
          </Sheet>
        ))}
    </section>
  )
}
