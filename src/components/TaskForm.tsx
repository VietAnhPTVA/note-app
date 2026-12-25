import { useId, useState, type FormEvent } from 'react'
import { useWorkspace } from '../hooks/useWorkspace'
import type { DateKey, Task, TaskInput } from '../types'
import { DateField } from './DateField'
import { SelectField } from './SelectField'
import { TimeField } from './TimeField'

interface Props {
  date: DateKey
  today: DateKey
  /** Có task thì form ở chế độ sửa. */
  task?: Task
  onSubmit: (input: TaskInput) => void
  onCancel?: () => void
}

export function TaskForm({ date, today, task, onSubmit, onCancel }: Props) {
  const timeId = useId()
  const [title, setTitle] = useState(task?.title ?? '')
  const [time, setTime] = useState(task?.time ?? '')
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId ?? '')
  const [taskDate, setTaskDate] = useState(date)
  // Đổi key sau mỗi lần thêm để ô giờ bỏ cả chữ đang gõ dở.
  const [submitCount, setSubmitCount] = useState(0)

  const workspace = useWorkspace()
  const organization = task
    ? workspace.organizations.find((item) => item.id === task.organizationId)
    : workspace.organization
  const assignees = organization && [
    { value: '', label: 'Chưa giao' },
    ...organization.members.map((member) => ({
      value: member.id,
      label: member.userId === workspace.user.id ? `${member.name} (bạn)` : member.name,
    })),
  ]

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    onSubmit({ title: trimmed, date: taskDate, time: time || null, assigneeId: assigneeId || null })
    setTitle('')
    setTime('')
    setAssigneeId('')
    setSubmitCount(submitCount + 1)
  }

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <input
        className="input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Ví dụ: Nộp báo cáo thực tập"
        aria-label="Tên việc"
        maxLength={200}
        autoFocus={Boolean(task)}
        required
      />
      <div className="task-form-row">
        {task && <DateField value={taskDate} today={today} onChange={setTaskDate} />}
        <div className="field">
          <label htmlFor={timeId}>Giờ</label>
          <TimeField key={submitCount} id={timeId} value={time} onChange={setTime} />
        </div>
        {assignees && (
          <SelectField
            label="Giao cho"
            value={assigneeId}
            options={assignees}
            onChange={setAssigneeId}
          />
        )}
        <div className="form-actions">
          {onCancel && (
            <button type="button" className="button" onClick={onCancel}>
              Hủy
            </button>
          )}
          <button className="button button-primary">{task ? 'Lưu' : 'Thêm việc'}</button>
        </div>
      </div>
    </form>
  )
}
