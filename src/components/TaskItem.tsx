import { differenceInCalendarDays } from 'date-fns'
import { ChevronDown, Flag, GraduationCap, Pencil, Repeat, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse } from '../lib/courses'
import { fromKey } from '../lib/date'
import { dragTask } from '../lib/drag'
import { findLabel } from '../lib/labels'
import { isOccurrence } from '../lib/repeat'
import { PRIORITY_NAMES, REPEAT_NAMES } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { DeleteRepeatDialog } from './DeleteRepeatDialog'
import { LabelDot } from './LabelDot'
import { StudyTaskText } from './StudyTaskText'
import { TaskForm } from './TaskForm'

interface Props {
  task: Task
  today: DateKey
  actions: TaskActions
  onRemove: (task: Task) => void
  /** Dòng của trang Học tập, có ngày thi và phòng thi. */
  study?: boolean
}

export function TaskItem({ task, today, actions, onRemove, study }: Props) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const { organization, organizations, labels, courses } = useWorkspace()
  const label = findLabel(labels, task.label)
  const course = findCourse(courses, task.courseId)
  // Trong tổ chức thì cần biết việc của ai, ở không gian cá nhân thì cần biết việc từ đâu.
  const owner = organizations.find((item) => item.id === task.organizationId)
  const context = organization
    ? owner?.members.find((member) => member.id === task.assigneeId)?.name
    : owner?.name
  const lateDays = task.done || task.exam ? 0 : differenceInCalendarDays(fromKey(today), fromKey(task.date))
  const hasMeta =
    context ||
    lateDays > 0 ||
    label ||
    course ||
    task.exam ||
    task.repeat ||
    task.priority !== 'normal'
  const doneSteps = task.steps.filter((step) => step.done).length

  if (mode === 'edit') {
    return (
      <li className="task-editing">
        <TaskForm
          date={task.date}
          today={today}
          task={task}
          onCancel={() => setMode('view')}
          onSubmit={(input, scope) => {
            actions.update(task, input, scope)
            setMode('view')
          }}
        />
      </li>
    )
  }

  return (
    <li className="task" data-done={task.done} {...dragTask(task)}>
      <div className="task-row">
        <label className="task-main">
          <input
            type="checkbox"
            className="checkbox"
            aria-label={task.title}
            checked={task.done}
            onChange={(event) => actions.setDone(task, event.target.checked)}
          />
          {study ? (
            <StudyTaskText task={task} today={today} />
          ) : (
            <>
              <span className="task-text">
                <span className="task-title">{task.title}</span>
                {hasMeta && (
                  <span className="task-meta">
                    {lateDays > 0 && <span className="task-late">Quá hạn {lateDays} ngày</span>}
                    {task.exam && (
                      <>
                        <span className="task-exam">
                          <GraduationCap />
                          Lịch thi
                        </span>
                        {task.exam.room && <span>Phòng {task.exam.room}</span>}
                        {task.exam.seat && <span>SBD {task.exam.seat}</span>}
                        {task.exam.duration && <span>{task.exam.duration} phút</span>}
                      </>
                    )}
                    {course && (
                      <span>
                        <LabelDot color={course.color} />
                        {course.name}
                      </span>
                    )}
                    {task.priority !== 'normal' && (
                      <span data-priority={task.priority}>
                        <Flag />
                        {PRIORITY_NAMES[task.priority]}
                      </span>
                    )}
                    {label && (
                      <span>
                        <LabelDot color={label.color} />
                        {label.name}
                      </span>
                    )}
                    {task.repeat && (
                      <span>
                        <Repeat />
                        {REPEAT_NAMES[task.repeat]}
                      </span>
                    )}
                    {context && <span>{context}</span>}
                  </span>
                )}
              </span>
              {task.time && <time className="task-time">{task.time}</time>}
            </>
          )}
        </label>
        <div className="task-actions">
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
            onClick={() => (isOccurrence(task) ? setMode('delete') : onRemove(task))}
            aria-label={`Xóa: ${task.title}`}
          >
            <Trash2 />
          </button>
        </div>
      </div>

      {(task.note || task.steps.length > 0) && (
        <div className="task-details">
          <button
            className="text-button details-toggle"
            aria-expanded={expanded}
            aria-controls={detailsId}
            aria-label={`Chi tiết: ${task.title}`}
            onClick={() => setExpanded(!expanded)}
          >
            {[
              task.steps.length > 0 && `Checklist ${doneSteps}/${task.steps.length}`,
              task.note && 'Mô tả',
            ]
              .filter(Boolean)
              .join(' · ')}
            <ChevronDown />
          </button>
          {expanded && (
            <div id={detailsId} className="task-details-body">
              {task.note && <p>{task.note}</p>}
              {task.steps.map((step) => (
                <label key={step.id} className="step" data-done={step.done}>
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={step.done}
                    disabled={task.done}
                    onChange={(event) => actions.setStepDone(task, step.id, event.target.checked)}
                  />
                  <span>{step.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'delete' && (
        <DeleteRepeatDialog
          task={task}
          onClose={() => setMode('view')}
          onDelete={(scope) => {
            setMode('view')
            if (scope === 'one') onRemove(task)
            else actions.stopRepeat(task)
          }}
        />
      )}
    </li>
  )
}
