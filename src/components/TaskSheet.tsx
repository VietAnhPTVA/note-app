import { Check, Pencil, RotateCcw, Sunrise, Timer, Trash2 } from 'lucide-react'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { formatRelativeShort, shiftDays } from '../lib/date'
import type { DateKey, Task } from '../types'
import { Sheet } from './Sheet'
import { TaskDetailsBody } from './TaskDetails'
import { TaskMeta } from './TaskMeta'

interface Props {
  task: Task
  today: DateKey
  actions: TaskActions
  onEdit: () => void
  onRemove: () => void
  /** Không có thì không hiện nút Ngày mai xử lý. */
  onMoveTask?: (taskId: string, date: DateKey) => void
  /** Không có thì không hiện nút Làm ngay. */
  onStart?: () => void
  onClose: () => void
}

/** Chi tiết một việc ở điện thoại, thay cho các nút nhỏ trên từng dòng. */
export function TaskSheet({
  task,
  today,
  actions,
  onEdit,
  onRemove,
  onMoveTask,
  onStart,
  onClose,
}: Props) {
  const { organization } = useWorkspace()
  // Việc hằng ngày thì mai đã có lần mới. Việc nhóm giao mà xem ở Cá nhân thì dời là đổi lịch của người khác.
  const canPostpone =
    onMoveTask &&
    task.date <= today &&
    task.repeat !== 'daily' &&
    !task.exam &&
    (!task.organizationId || organization)

  return (
    <Sheet title={task.title} onClose={onClose}>
      <p className="task-sheet-when">
        {[formatRelativeShort(task.date, today), task.time].filter(Boolean).join(', ')}
      </p>
      <TaskMeta task={task} today={today} />
      <TaskDetailsBody task={task} actions={actions} />
      <button
        className={task.done ? 'button' : 'button button-primary'}
        onClick={() => {
          onClose()
          actions.setDone(task, !task.done)
        }}
      >
        {task.done ? <RotateCcw /> : <Check />}
        {task.done ? 'Đánh dấu chưa xong' : 'Đã xong'}
      </button>
      {!task.done && (
        <>
          {onStart && (
            <button
              className="button"
              onClick={() => {
                onClose()
                onStart()
              }}
            >
              <Timer />
              Làm ngay
            </button>
          )}
          <div className="sheet-buttons">
            <button className="button" onClick={onEdit}>
              <Pencil />
              Sửa
            </button>
            {canPostpone && (
              <button
                className="button"
                onClick={() => {
                  onClose()
                  onMoveTask(task.id, shiftDays(today, 1))
                }}
              >
                <Sunrise />
                Ngày mai xử lý
              </button>
            )}
          </div>
          <button className="button button-danger-text sheet-remove" onClick={onRemove}>
            <Trash2 />
            Xóa việc
          </button>
        </>
      )}
    </Sheet>
  )
}
