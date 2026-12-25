import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatShort, toKey } from '../lib/date'
import { getDirections, IDEA_STATUS_NAMES } from '../lib/ideas'
import type { DateKey, Idea, Task } from '../types'

interface Props {
  idea: Idea
  open: boolean
  today: DateKey
  tasks: Task[]
  onSelect: () => void
  /** Chi tiết mở ngay dưới dòng. Màn rộng không truyền vì chi tiết nằm ở cột bên cạnh. */
  children?: ReactNode
  /** Dòng có tự mở ra hay chỉ để chọn. */
  expandable: boolean
}

export function IdeaItem({ idea, open, today, tasks, onSelect, children, expandable }: Props) {
  const directions = getDirections(idea, tasks, today)
  const next = directions.find((item) => !item.done)?.direction
  const doneCount = directions.filter((item) => item.done).length

  return (
    <li>
      <button
        className="idea-trigger"
        aria-expanded={expandable ? open : undefined}
        aria-current={!expandable && open ? 'true' : undefined}
        onClick={onSelect}
      >
        {expandable && <ChevronDown />}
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
      {children}
    </li>
  )
}
