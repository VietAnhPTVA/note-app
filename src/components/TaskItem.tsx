import { differenceInCalendarDays } from 'date-fns'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import { fromKey } from '../lib/date'
import type { DateKey, Task } from '../types'
import { TaskForm } from './TaskForm'

interface Props {
  task: Task
  today: DateKey
  actions: TaskActions
  onRemove: (task: Task) => void
}

export function TaskItem({ task, today, actions, onRemove }: Props) {
  const [editing, setEditing] = useState(false)
  const lateDays = task.done ? 0 : differenceInCalendarDays(fromKey(today), fromKey(task.date))

  if (editing) {
    return (
      <li className="task-editing">
        <TaskForm
          date={task.date}
          today={today}
          task={task}
          onCancel={() => setEditing(false)}
          onSubmit={(input) => {
            actions.update(task.id, input)
            setEditing(false)
          }}
        />
      </li>
    )
  }

  return (
    <li className="task" data-done={task.done}>
      <label className="task-main">
        <input
          type="checkbox"
          className="checkbox"
          checked={task.done}
          onChange={(event) => actions.setDone(task.id, event.target.checked)}
        />
        <span className="task-text">
          <span className="task-title">{task.title}</span>
          {lateDays > 0 && <span className="task-late">Quá hạn {lateDays} ngày</span>}
        </span>
        {task.time && <time className="task-time">{task.time}</time>}
      </label>
      <div className="task-actions">
        <button
          className="icon-button"
          disabled={task.done}
          onClick={() => setEditing(true)}
          aria-label={`Sửa: ${task.title}`}
        >
          <Pencil />
        </button>
        <button
          className="icon-button icon-button-danger"
          disabled={task.done}
          onClick={() => onRemove(task)}
          aria-label={`Xóa: ${task.title}`}
        >
          <Trash2 />
        </button>
      </div>
    </li>
  )
}
