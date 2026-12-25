import type { FormEvent } from 'react'
import { IDEA_STATUSES, type Direction } from '../../shared/ideas'
import { MAX_STEPS } from '../../shared/tasks'
import type { IdeaChanges } from '../hooks/useIdeas'
import type { TaskActions } from '../hooks/useTasks'
import { formatRelative } from '../lib/date'
import { createId } from '../lib/id'
import { getDirections, IDEA_STATUS_NAMES } from '../lib/ideas'
import type { DateKey, Idea, Task } from '../types'
import { SegmentedField } from './SegmentedField'

const STATUS_OPTIONS = IDEA_STATUSES.map((value) => ({ value, label: IDEA_STATUS_NAMES[value] }))

interface Props {
  idea: Idea
  today: DateKey
  tasks: Task[]
  taskActions: TaskActions
  /** Hướng đi đang gõ dở, giữ ở trang để xem ý tưởng khác rồi quay lại vẫn còn. */
  draft: string
  onDraftChange: (draft: string) => void
  onUpdate: (changes: IdeaChanges) => void
  onEdit: () => void
  onRemove: () => void
  onSchedule: (direction: Direction) => void
  onOpenDay: (date: DateKey) => void
}

export function IdeaDetails({
  idea,
  today,
  tasks,
  taskActions,
  draft,
  onDraftChange,
  onUpdate,
  onEdit,
  onRemove,
  onSchedule,
  onOpenDay,
}: Props) {
  const setDone = (direction: Direction, task: Task | undefined, done: boolean) => {
    if (task && !task.seriesId) return taskActions.setDone(task, done)
    onUpdate({
      directions: idea.directions.map((item) =>
        item.id === direction.id ? { ...item, done } : item,
      ),
    })
  }

  const addDirection = (event: FormEvent) => {
    event.preventDefault()
    const title = draft.trim()
    if (!title) return
    onUpdate({
      directions: [...idea.directions, { id: createId(), title, done: false }],
    })
    onDraftChange('')
  }

  return (
    <div className="idea-details">
      {idea.note && <p>{idea.note}</p>}
      <h3>Hướng đi</h3>
      {idea.directions.length > 0 && (
        <ul>
          {getDirections(idea, tasks, today).map(({ direction, task, done }) => (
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
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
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
          onChange={(status) => onUpdate({ status })}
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
  )
}
