import { useWorkspace } from '../hooks/useWorkspace'
import { findLabel } from '../lib/labels'
import type { Task } from '../types'
import { LabelDot } from './LabelDot'

interface Props {
  /** Mọi việc của hôm nay, kể cả việc đã xong để tính số đếm. */
  tasks: Task[]
  currentId: string | null
  onSelect: (id: string | null) => void
}

/** Việc hôm nay cạnh đồng hồ, bấm để chọn việc đang làm, bấm lại để bỏ chọn. */
export function FocusTasks({ tasks, currentId, onSelect }: Props) {
  const { labels } = useWorkspace()
  const openTasks = tasks.filter((task) => !task.done)

  return (
    <section className="card" aria-labelledby="focus-tasks">
      <div className="card-head">
        <h2 id="focus-tasks">Chọn việc đang làm</h2>
        {tasks.length > 0 && (
          <p>
            Hôm nay xong {tasks.length - openTasks.length}/{tasks.length} việc
          </p>
        )}
      </div>
      {openTasks.length === 0 ? (
        <p className="empty">
          {tasks.length > 0 ? 'Hôm nay hết việc' : 'Hôm nay chưa có việc nào'}
        </p>
      ) : (
        <ul className="focus-tasks">
          {openTasks.map((task) => {
            const label = findLabel(labels, task.label)
            const selected = task.id === currentId
            return (
              <li key={task.id}>
                <button aria-pressed={selected} onClick={() => onSelect(selected ? null : task.id)}>
                  <span className="break-anywhere">{task.title}</span>
                  {label && (
                    <small>
                      <LabelDot color={label.color} />
                      {label.name}
                    </small>
                  )}
                  {task.time && <time>{task.time}</time>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
