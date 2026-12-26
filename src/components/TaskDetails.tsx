import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import type { Task } from '../types'

interface Props {
  task: Task
  actions: TaskActions
}

/** Mô tả và các bước tick được của một việc. */
export function TaskDetailsBody({ id, task, actions }: Props & { id?: string }) {
  if (!task.note && task.steps.length === 0) return null
  return (
    <div id={id} className="task-details-body">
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
  )
}

/** Mô tả và checklist của một việc, thu gọn sẵn. Việc không có cả hai thì không hiện gì. */
export function TaskDetails({ task, actions }: Props) {
  const [expanded, setExpanded] = useState(false)
  const id = useId()
  if (!task.note && task.steps.length === 0) return null
  const doneSteps = task.steps.filter((step) => step.done).length

  return (
    <div className="task-details">
      <button
        className="text-button details-toggle"
        aria-expanded={expanded}
        aria-controls={id}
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
      {expanded && <TaskDetailsBody id={id} task={task} actions={actions} />}
    </div>
  )
}
