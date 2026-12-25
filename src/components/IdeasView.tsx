import { Search } from 'lucide-react'
import { useState } from 'react'
import { IDEA_STATUSES, type Direction } from '../../shared/ideas'
import { useIdeas } from '../hooks/useIdeas'
import type { TaskActions } from '../hooks/useTasks'
import { formatRelative } from '../lib/date'
import { IDEA_STATUS_NAMES, searchIdeas, type IdeaFilter } from '../lib/ideas'
import type { DateKey, Idea, Task, TaskInput } from '../types'
import { IdeaDialog } from './IdeaDialog'
import { IdeaItem } from './IdeaItem'
import { LoadStatus } from './LoadStatus'
import { SegmentedField } from './SegmentedField'
import { TaskDialog } from './TaskDialog'

const STATUS_OPTIONS: { value: IdeaFilter['status']; label: string }[] = [
  { value: '', label: 'Tất cả' },
  ...IDEA_STATUSES.map((value) => ({ value, label: IDEA_STATUS_NAMES[value] })),
]

interface Props {
  today: DateKey
  tasks: Task[]
  taskActions: TaskActions
  /** Ý tưởng đang mở chi tiết. */
  openId: string | null
  onOpenChange: (id: string | null) => void
  onAdd: () => void
  onOpenDay: (date: DateKey) => void
  onNotify: (text: string, undo?: () => void) => void
  onSaveError: () => void
}

export function IdeasView({
  today,
  tasks,
  taskActions,
  openId,
  onOpenChange,
  onAdd,
  onOpenDay,
  onNotify,
  onSaveError,
}: Props) {
  const { ideas, query, actions } = useIdeas(onSaveError)
  const [filter, setFilter] = useState<IdeaFilter>({ text: '', status: '' })
  const [editing, setEditing] = useState<Idea | null>(null)
  const [scheduling, setScheduling] = useState<{ idea: Idea; direction: Direction } | null>(null)
  const results = searchIdeas(ideas, filter)

  const remove = (idea: Idea) => {
    actions.remove(idea.id)
    onNotify('Đã xóa ý tưởng', () => actions.restore(idea))
  }

  const schedule = (input: TaskInput) => {
    if (!scheduling) return
    const taskId = taskActions.add(input)
    // Lấy bản mới nhất, vì danh sách có thể đã đổi trong lúc hộp thoại đang mở.
    const idea = ideas.find((item) => item.id === scheduling.idea.id) ?? scheduling.idea
    actions.update(idea.id, {
      status: 'doing',
      directions: idea.directions.map((item) =>
        item.id === scheduling.direction.id ? { ...item, taskId } : item,
      ),
    })
    setScheduling(null)
    onNotify(`Đã thêm việc vào ${formatRelative(input.date, today).toLowerCase()}`)
  }

  return (
    <div className="stack narrow-view">
      <header className="page-header">
        <div>
          <h1>Ý tưởng</h1>
          <p>Ghi lại điều vừa nghĩ ra và các hướng để làm, chỉ mình bạn thấy.</p>
        </div>
        <button className="button button-primary" onClick={onAdd}>
          Thêm ý tưởng
        </button>
      </header>

      {!query.data && <LoadStatus query={query} />}
      {query.data && ideas.length === 0 && (
        <div className="card">
          <p className="empty">
            Chưa có ý tưởng nào. Nghĩ ra gì thì ghi ngay một dòng, hướng đi thêm sau cũng được.
          </p>
        </div>
      )}
      {ideas.length > 0 && (
        <>
          <div className="idea-filter" role="search">
            <div className="search-input">
              <Search />
              <input
                className="input"
                value={filter.text}
                onChange={(event) => setFilter({ ...filter, text: event.target.value })}
                aria-label="Tìm ý tưởng"
                placeholder="Tìm trong ý tưởng và hướng đi"
              />
            </div>
            <SegmentedField
              label="Lọc theo trạng thái"
              value={filter.status}
              options={STATUS_OPTIONS}
              onChange={(status) => setFilter({ ...filter, status })}
            />
          </div>
          <section className="card" aria-label="Danh sách ý tưởng">
            {results.length === 0 && <p className="empty">Không có ý tưởng nào khớp</p>}
            <ul className="idea-list">
              {results.map((idea) => (
                <IdeaItem
                  key={idea.id}
                  idea={idea}
                  open={idea.id === openId}
                  today={today}
                  tasks={tasks}
                  actions={actions}
                  taskActions={taskActions}
                  onToggle={() => onOpenChange(idea.id === openId ? null : idea.id)}
                  onEdit={() => setEditing(idea)}
                  onRemove={() => remove(idea)}
                  onSchedule={(direction) => setScheduling({ idea, direction })}
                  onOpenDay={onOpenDay}
                />
              ))}
            </ul>
          </section>
        </>
      )}

      {editing && (
        <IdeaDialog
          idea={editing}
          onSaved={() => setEditing(null)}
          onClose={() => setEditing(null)}
        />
      )}
      {scheduling && (
        <TaskDialog
          date={today}
          today={today}
          draft={{ title: scheduling.direction.title, note: `Ý tưởng: ${scheduling.idea.title}` }}
          onSubmit={schedule}
          onClose={() => setScheduling(null)}
        />
      )}
    </div>
  )
}
