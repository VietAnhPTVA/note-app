import type { ReactNode } from 'react'
import type { DateKey, RepeatScope, Task, TaskDraft, TaskInput, TimeKey } from '../types'
import { TaskForm } from './TaskForm'

interface Props {
  /** Mặc định là "Thêm việc" hoặc "Sửa việc". */
  title?: string
  /** Nằm giữa tiêu đề và form. */
  header?: ReactNode
  defaultTitle?: string
  onTitleChange?: (title: string) => void
  date: DateKey
  today: DateKey
  /** Giờ điền sẵn khi thêm việc mới. */
  time?: TimeKey
  task?: Task
  /** Nội dung điền sẵn khi tạo việc từ nơi khác, có kèm ô chọn ngày. */
  draft?: TaskDraft
  onSubmit: (input: TaskInput, scope: RepeatScope) => void
  onClose: () => void
  onRemove?: () => void
}

/** Form thêm, sửa việc dạng hộp thoại, cho lưới tuần không đủ chỗ mở form tại chỗ. */
export function TaskDialog({ onClose, title, header, ...formProps }: Props) {
  const heading = title ?? (formProps.task ? 'Sửa việc' : 'Thêm việc')
  return (
    <dialog
      className="dialog task-dialog"
      aria-label={heading}
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      // React chuyển sự kiện close của hộp thoại nhãn bên trong lên đây, phải bỏ qua.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <h2>{heading}</h2>
      {header}
      <TaskForm {...formProps} onCancel={onClose} />
    </dialog>
  )
}
