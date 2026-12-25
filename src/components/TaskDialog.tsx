import type { DateKey, RepeatScope, Task, TaskInput, TimeKey } from '../types'
import { TaskForm } from './TaskForm'

interface Props {
  date: DateKey
  today: DateKey
  /** Giờ điền sẵn khi thêm việc mới. */
  time?: TimeKey
  task?: Task
  onSubmit: (input: TaskInput, scope: RepeatScope) => void
  onClose: () => void
}

/** Form thêm, sửa việc dạng hộp thoại, cho lưới tuần không đủ chỗ mở form tại chỗ. */
export function TaskDialog({ onClose, ...formProps }: Props) {
  return (
    <dialog
      className="dialog task-dialog"
      aria-label={formProps.task ? 'Sửa việc' : 'Thêm việc'}
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      onClose={onClose}
    >
      <h2>{formProps.task ? 'Sửa việc' : 'Thêm việc'}</h2>
      <TaskForm {...formProps} onCancel={onClose} />
    </dialog>
  )
}
