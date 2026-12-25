import { ChevronDown } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { IDEA_STATUSES, type Direction } from '../../shared/ideas'
import { MAX_STEPS } from '../../shared/tasks'
import type { IdeaActions } from '../hooks/useIdeas'
import type { TaskActions } from '../hooks/useTasks'
import { formatRelative, formatShort, toKey } from '../lib/date'
import { createId } from '../lib/id'
import { findDirectionTask, IDEA_STATUS_NAMES, isDirectionDone } from '../lib/ideas'
import type { DateKey, Idea, Task } from '../types'
import { SegmentedField } from './SegmentedField'

const STATUS_OPTIONS = IDEA_STATUSES.map((value) => ({ value, label: IDEA_STATUS_NAMES[value] }))

interface Props {
  idea: Idea
  open: boolean
  today: DateKey
  tasks: Task[]
  actions: IdeaActions
  taskActions: TaskActions
  onToggle: () => void
  onEdit: () => void
  onRemove: () => void
  onSchedule: (direction: Direction) => void
  onOpenDay: (date: DateKey) => void
}

export function IdeaItem({
  idea,
  open,
  today,
  tasks,
  actions,
  taskActions,
  onToggle,
  onEdit,
  onRemove,
  onSchedule,
  onOpenDay,
}: Props) {
  const [newDirection, setNewDirection] = useState('')
  const directions = idea.directions.map((direction) => {
    const task = findDirectionTask(direction, tasks, today)
    return { direction, task, done: isDirectionDone(direction, task) }
  })
  const next = directions.find((item) => !item.done)?.direction
  const doneCount = directions.filter((item) => item.done).length

  const setDone = (direction: Direction, task: Task | undefined, done: boolean) => {
    if (task && !task.seriesId) return taskActions.setDone(task, done)
    actions.update(idea.id, {
      directions: idea.directions.map((item) =>
        item.id === direction.id ? { ...item, done } : item,
      ),
    })
  }

  const addDirection = (event: FormEvent) => {
    event.preventDefault()
    const title = newDirection.trim()
    if (!title) return
    actions.update(idea.id, {
      directions: [...idea.directions, { id: createId(), title, done: false }],
    })
    setNewDirection('')
  }

  return (
    <li>
      <button className="idea-trigger" aria-expanded={open} onClick={onToggle}>
        <ChevronDown />
        <span className="member-text">
          <strong className="break-anywhere">{idea.title}</strong>
          {idea.status !== 'done' && (
            <span className="truncate">
              {next
                ? `Tiếp theo: ${next.title}`
                : directions.length > 0
                  ? 'Đã làm hết các hướng'
                  : 'Chưa có hướng đi'}
            </span>
          )}
          <span className="task-meta">
            <span data-status={idea.status}>{IDEA_STATUS_NAMES[idea.status]}</span>
            {directions.length > 0 && (
              <span>
                {doneCount}/{directions.length} hướng
              </span>
            )}
            <span>Ghi ngày {formatShort(toKey(new Date(idea.createdAt)))}</span>
          </span>
        </span>
      </button>

      {open && (
        <div className="idea-details">
          {idea.note && <p>{idea.note}</p>}
          <h3>Hướng đi</h3>
          {directions.length > 0 && (
            <ul>
              {directions.map(({ direction, task, done }) => (
                <li key={direction.id} className="idea-direction">
                  <label className="step" data-done={done}>
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={done}
                      onChange={(event) => setDone(direction, task, event.target.checked)}
                    />
                    <span>{direction.title}</span>
                  </label>
                  {task ? (
                    <button
                      className="text-button"
                      aria-label={`Mở ngày của việc: ${direction.title}`}
                      onClick={() => onOpenDay(task.date)}
                    >
                      {formatRelative(task.date, today)}
                    </button>
                  ) : (
                    !done && (
                      <button
                        className="text-button"
                        aria-label={`Lên lịch: ${direction.title}`}
                        onClick={() => onSchedule(direction)}
                      >
                        Lên lịch
                      </button>
                    )
                  )}
                </li>
              ))}
            </ul>
          )}
          {idea.directions.length < MAX_STEPS && (
            <form className="idea-add" onSubmit={addDirection}>
              <input
                className="input"
                value={newDirection}
                onChange={(event) => setNewDirection(event.target.value)}
                aria-label="Hướng đi mới"
                placeholder="Bước tiếp theo có thể làm là gì?"
                maxLength={200}
              />
              <button className="button">Thêm</button>
            </form>
          )}
          <div className="idea-foot">
            <SegmentedField
              label="Trạng thái"
              value={idea.status}
              options={STATUS_OPTIONS}
              onChange={(status) => actions.update(idea.id, { status })}
            />
            <div className="form-actions">
              <button className="button button-danger-text" onClick={onRemove}>
                Xóa
              </button>
              <button className="button" onClick={onEdit}>
                Sửa
              </button>
            </div>
          </div>
        </div>
      )}
    </li>
  )
}
