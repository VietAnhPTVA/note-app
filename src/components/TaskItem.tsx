import { Pencil, Timer, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery'
import type { TaskActions } from '../hooks/useTasks'
import { dragTask } from '../lib/drag'
import { isOccurrence } from '../lib/repeat'
import { canStart } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { DeleteRepeatDialog } from './DeleteRepeatDialog'
import { TaskDetails } from './TaskDetails'
import { TaskDialog } from './TaskDialog'
import { TaskForm } from './TaskForm'
import { TaskMeta } from './TaskMeta'
import { TaskSheet } from './TaskSheet'

interface Props {
  task: Task
  today: DateKey
  actions: TaskActions
  onRemove: (task: Task) => void
  /** Có thì bảng chi tiết ở điện thoại thêm nút Ngày mai xử lý. */
  onMoveTask?: (taskId: string, date: DateKey) => void
  /** Có thì việc hôm nay thêm nút Làm ngay, mở trang Vườn tập trung. */
  onStart?: (task: Task) => void
  /** Nút chính của dòng, thay cho các icon. */
  action?: ReactNode
}

export function TaskItem({ task, today, actions, onRemove, onMoveTask, onStart, action }: Props) {
  const [mode, setMode] = useState<'view' | 'open' | 'edit' | 'delete'>('view')
  const isWide = useMediaQuery('(min-width: 64rem)')
  const close = () => setMode('view')
  const remove = () => {
    if (isOccurrence(task)) return setMode('delete')
    close()
    onRemove(task)
  }

  const start = onStart && canStart(task, today) ? () => onStart(task) : undefined

  const formProps = { date: task.date, today, task }
  if (mode === 'edit' && isWide) {
    return (
      <li className="task-editing">
        <TaskForm
          {...formProps}
          onCancel={close}
          onSubmit={(input, scope) => {
            actions.update(task, input, scope)
            close()
          }}
        />
      </li>
    )
  }

  const checkbox = (
    <input
      type="checkbox"
      className="checkbox"
      aria-label={task.title}
      checked={task.done}
      onChange={(event) => actions.setDone(task, event.target.checked)}
    />
  )
  const content = (
    <>
      <span className="task-text">
        <span className="task-title">{task.title}</span>
        <TaskMeta task={task} today={today} showDetails={!isWide} />
      </span>
      {task.time && <time className="task-time">{task.time}</time>}
    </>
  )

  return (
    <li className="task" data-done={task.done} {...dragTask(task)}>
      <div className="task-row">
        {isWide ? (
          <label className="task-main">
            {checkbox}
            {content}
          </label>
        ) : (
          <>
            <label className="task-tick">{checkbox}</label>
            <button
              className="task-main"
              aria-label={`Mở việc: ${task.title}`}
              onClick={() => setMode('open')}
            >
              {content}
            </button>
          </>
        )}
        {action}
        {isWide && !action && (
          <div className="task-actions">
            {start && (
              <button
                className="icon-button"
                onClick={start}
                aria-label={`Làm ngay: ${task.title}`}
                title="Làm ngay"
              >
                <Timer />
              </button>
            )}
            <button
              className="icon-button"
              disabled={task.done}
              onClick={() => setMode('edit')}
              aria-label={`Sửa: ${task.title}`}
            >
              <Pencil />
            </button>
            <button
              className="icon-button icon-button-danger"
              disabled={task.done}
              onClick={remove}
              aria-label={`Xóa: ${task.title}`}
            >
              <Trash2 />
            </button>
          </div>
        )}
      </div>

      {isWide && <TaskDetails task={task} actions={actions} />}

      {mode === 'open' && (
        <TaskSheet
          task={task}
          today={today}
          actions={actions}
          onEdit={() => setMode('edit')}
          onRemove={remove}
          onMoveTask={onMoveTask}
          onStart={start}
          onClose={close}
        />
      )}
      {mode === 'edit' && (
        <TaskDialog
          {...formProps}
          onClose={close}
          onSubmit={(input, scope) => {
            actions.update(task, input, scope)
            close()
          }}
        />
      )}
      {mode === 'delete' && (
        <DeleteRepeatDialog
          task={task}
          onClose={close}
          onDelete={(scope) => {
            close()
            if (scope === 'one') onRemove(task)
            else actions.stopRepeat(task)
          }}
        />
      )}
    </li>
  )
}
