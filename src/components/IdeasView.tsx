import { Plus, Search } from 'lucide-react'
import { useId, useState } from 'react'
import { IDEA_STATUSES, type Direction } from '../../shared/ideas'
import { useIdeas, type IdeaChanges } from '../hooks/useIdeas'
import { useMediaQuery } from '../hooks/useMediaQuery'
import type { TaskActions } from '../hooks/useTasks'
import { formatRelative } from '../lib/date'
import { IDEA_STATUS_NAMES, searchIdeas, type IdeaFilter } from '../lib/ideas'
import type { DateKey, Idea, Task, TaskInput } from '../types'
import { IdeaDetails } from './IdeaDetails'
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
  onSaveError: (error?: Error) => void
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
  const headingId = useId()
  const { ideas, query, actions } = useIdeas(onSaveError)
  const [filter, setFilter] = useState<IdeaFilter>({ text: '', status: '' })
  const [editing, setEditing] = useState<Idea | null>(null)
  const [scheduling, setScheduling] = useState<{ idea: Idea; direction: Direction } | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const results = searchIdeas(ideas, filter)
  // Cột chi tiết ở màn rộng luôn có nội dung, chưa chọn gì thì lấy ý tưởng đầu danh sách.
  const isWide = useMediaQuery('(min-width: 80rem)')
  const opened = results.find((idea) => idea.id === openId) ?? (isWide ? results[0] : undefined)

  const remove = (idea: Idea) => {
    actions.remove(idea.id)
    onNotify('Đã xóa ý tưởng', () => actions.restore(idea))
  }

  const update = (id: string, changes: IdeaChanges) => {
    // Đổi trạng thái làm danh sách xếp lại, nên ghim ý tưởng đang xem để chi tiết không nhảy.
    onOpenChange(id)
    actions.update(id, changes)
  }

  const schedule = (input: TaskInput) => {
    if (!scheduling) return
    const taskId = taskActions.add(input)
    // Lấy bản mới nhất, vì danh sách có thể đã đổi trong lúc hộp thoại đang mở.
    const idea = ideas.find((item) => item.id === scheduling.idea.id) ?? scheduling.idea
    update(idea.id, {
      status: 'doing',
      directions: idea.directions.map((item) =>
        item.id === scheduling.direction.id ? { ...item, taskId } : item,
      ),
    })
    setScheduling(null)
    onNotify(`Đã thêm việc vào ${formatRelative(input.date, today).toLowerCase()}`)
  }

  const details = opened && (
    <IdeaDetails
      key={opened.id}
      idea={opened}
      today={today}
      tasks={tasks}
      taskActions={taskActions}
      draft={drafts[opened.id] ?? ''}
      onDraftChange={(draft) => setDrafts({ ...drafts, [opened.id]: draft })}
      onUpdate={(changes) => update(opened.id, changes)}
      onEdit={() => setEditing(opened)}
      onRemove={() => remove(opened)}
      onSchedule={(direction) => setScheduling({ idea: opened, direction })}
      onOpenDay={onOpenDay}
    />
  )

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Ý tưởng</h1>
          <p>Ghi lại điều vừa nghĩ ra và các bước để làm, chỉ mình bạn thấy.</p>
        </div>
        <button className="button button-primary" onClick={onAdd}>
          <Plus />
          Thêm ý tưởng
        </button>
      </header>

      {!query.data && <LoadStatus query={query} />}
      {query.data && ideas.length === 0 && (
        <div className="card">
          <p className="empty empty-bamboo">
            Chưa có ý tưởng nào. Nghĩ ra gì thì ghi ngay một dòng, các bước thêm sau cũng được.
          </p>
        </div>
      )}
      {ideas.length > 0 && (
        <div className="columns columns-end">
          <div className="stack">
            <div className="idea-filter" role="search">
              <div className="search-input">
                <Search />
                <input
                  className="input"
                  value={filter.text}
                  onChange={(event) => setFilter({ ...filter, text: event.target.value })}
                  aria-label="Tìm ý tưởng"
                  placeholder="Tìm trong ý tưởng và các bước"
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
                    open={idea === opened}
                    expandable={!isWide}
                    today={today}
                    tasks={tasks}
                    onSelect={() => onOpenChange(!isWide && idea === opened ? null : idea.id)}
                  >
                    {!isWide && idea === opened && details}
                  </IdeaItem>
                ))}
              </ul>
            </section>
          </div>
          {isWide && opened && (
            <section className="card idea-panel" aria-labelledby={headingId}>
              <h2 id={headingId}>{opened.title}</h2>
              {details}
            </section>
          )}
        </div>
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
