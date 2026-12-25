import { ChevronDown } from 'lucide-react'
import { useId, useImperativeHandle, useRef, useState, type FormEvent, type Ref } from 'react'
import {
  LABELS,
  MAX_NOTE_LENGTH,
  PRIORITIES,
  REPEATS,
  type Label,
  type Priority,
  type Repeat,
} from '../../shared/tasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { isOccurrence } from '../lib/repeat'
import { EMPTY_TASK, LABEL_NAMES, PRIORITY_NAMES, REPEAT_NAMES } from '../lib/tasks'
import type { DateKey, RepeatScope, Task, TaskInput, TimeKey } from '../types'
import { DateField } from './DateField'
import { ScopeField } from './ScopeField'
import { SelectField } from './SelectField'
import { StepsField } from './StepsField'
import { TimeField } from './TimeField'

const LABEL_OPTIONS: { value: Label | ''; label: string; dot?: Label }[] = [
  { value: '', label: 'Không nhãn' },
  ...LABELS.map((value) => ({ value, label: LABEL_NAMES[value], dot: value })),
]
const PRIORITY_OPTIONS = PRIORITIES.map((value) => ({ value, label: PRIORITY_NAMES[value] }))
const REPEAT_OPTIONS: { value: Repeat | ''; label: string }[] = [
  { value: '', label: 'Không lặp' },
  ...REPEATS.map((value) => ({ value, label: REPEAT_NAMES[value] })),
]

export interface TaskFormHandle {
  /** Điền sẵn giờ rồi đưa con trỏ vào ô tên việc. */
  startAt: (time: TimeKey) => void
}

interface Props {
  date: DateKey
  today: DateKey
  /** Giờ điền sẵn cho việc mới. */
  time?: TimeKey
  /** Có task thì form ở chế độ sửa. */
  task?: Task
  onSubmit: (input: TaskInput, scope: RepeatScope) => void
  onCancel?: () => void
  ref?: Ref<TaskFormHandle>
}

export function TaskForm({
  date,
  today,
  time: initialTime = '',
  task,
  onSubmit,
  onCancel,
  ref,
}: Props) {
  const initial = task ?? EMPTY_TASK
  const timeId = useId()
  const noteId = useId()
  const titleRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState(task?.title ?? '')
  const [time, setTime] = useState(task ? (task.time ?? '') : initialTime)
  const [assigneeId, setAssigneeId] = useState(initial.assigneeId ?? '')
  const [taskDate, setTaskDate] = useState(date)
  const [label, setLabel] = useState<Label | ''>(initial.label ?? '')
  const [priority, setPriority] = useState<Priority>(initial.priority)
  const [repeat, setRepeat] = useState<Repeat | ''>(initial.repeat ?? '')
  const [note, setNote] = useState(initial.note)
  const [steps, setSteps] = useState(initial.steps)
  const [scope, setScope] = useState<RepeatScope>('one')
  const [showDetails, setShowDetails] = useState(Boolean(note || steps.length > 0))
  // Đổi key để ô giờ bỏ cả chữ đang gõ dở.
  const [timeKey, setTimeKey] = useState(0)

  useImperativeHandle(ref, () => ({
    startAt: (next) => {
      setTime(next)
      setTimeKey((key) => key + 1)
      titleRef.current?.focus()
    },
  }))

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
  const asksScope = task && isOccurrence(task)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    onSubmit(
      {
        title: trimmed,
        date: taskDate,
        time: time || null,
        assigneeId: assigneeId || null,
        priority,
        label: label || null,
        note: note.trim(),
        steps: steps
          .map((step) => ({ ...step, title: step.title.trim() }))
          .filter((step) => step.title),
        repeat: repeat || null,
      },
      scope,
    )
    if (task) return
    setTitle('')
    setTime('')
    setAssigneeId('')
    setLabel('')
    setPriority('normal')
    setRepeat('')
    setNote('')
    setSteps([])
    setShowDetails(false)
    setTimeKey(timeKey + 1)
  }

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <input
        ref={titleRef}
        className="input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Ví dụ: Nộp báo cáo thực tập"
        aria-label="Tên việc"
        maxLength={200}
        autoFocus={Boolean(onCancel)}
        required
      />
      {asksScope && <ScopeField legend="Áp dụng cho" value={scope} onChange={setScope} />}
      <div className="task-form-row">
        {task && <DateField value={taskDate} today={today} onChange={setTaskDate} />}
        <div className="field">
          <label htmlFor={timeId}>Giờ</label>
          <TimeField key={timeKey} id={timeId} value={time} onChange={setTime} />
        </div>
        <SelectField label="Nhãn" value={label} options={LABEL_OPTIONS} onChange={setLabel} />
        <SelectField
          label="Ưu tiên"
          value={priority}
          options={PRIORITY_OPTIONS}
          onChange={setPriority}
        />
        {!(asksScope && scope === 'one') && (
          <SelectField
            label="Lặp lại"
            value={repeat}
            options={REPEAT_OPTIONS}
            onChange={setRepeat}
          />
        )}
        {assignees && (
          <SelectField
            label="Giao cho"
            value={assigneeId}
            options={assignees}
            onChange={setAssigneeId}
          />
        )}
      </div>
      {showDetails && (
        <>
          <div className="form-field">
            <label htmlFor={noteId}>Mô tả</label>
            <textarea
              id={noteId}
              className="input"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={MAX_NOTE_LENGTH}
            />
          </div>
          <StepsField steps={steps} onChange={setSteps} />
        </>
      )}
      <div className="task-form-foot">
        <button
          type="button"
          className="text-button details-toggle"
          aria-expanded={showDetails}
          onClick={() => setShowDetails(!showDetails)}
        >
          Mô tả và checklist
          <ChevronDown />
        </button>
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
