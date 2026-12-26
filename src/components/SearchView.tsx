import { Search } from 'lucide-react'
import { useState } from 'react'
import { PRIORITIES } from '../../shared/tasks'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { formatDay, formatShort } from '../lib/date'
import { getUsableLabels, toLabelOptions } from '../lib/labels'
import { groupByDate, PRIORITY_NAMES, searchTasks, type TaskFilter } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { SelectField } from './SelectField'
import { TaskList } from './TaskList'

const EMPTY_FILTER: TaskFilter = { text: '', label: '', priority: '', status: '' }
const MAX_RESULTS = 100

const PRIORITY_OPTIONS = [
  { value: '' as const, label: 'Mọi ưu tiên' },
  ...PRIORITIES.map((value) => ({ value, label: PRIORITY_NAMES[value] })),
]
const STATUS_OPTIONS: { value: TaskFilter['status']; label: string }[] = [
  { value: '', label: 'Mọi trạng thái' },
  { value: 'open', label: 'Chưa xong' },
  { value: 'done', label: 'Đã xong' },
]

interface Props {
  today: DateKey
  tasks: Task[]
  actions: TaskActions
  onOpenDay: (date: DateKey) => void
  onRemove: (task: Task) => void
}

export function SearchView({ today, tasks, actions, onOpenDay, onRemove }: Props) {
  const { labels, organization, courses } = useWorkspace()
  const usableLabels = getUsableLabels(labels, organization?.id ?? null, tasks)
  const [filter, setFilter] = useState(EMPTY_FILTER)
  const change = (changes: Partial<TaskFilter>) => setFilter({ ...filter, ...changes })

  const isFiltering = Object.values(filter).some((value) => value.trim())
  const results = isFiltering ? searchTasks(tasks, filter, today, courses) : []
  const days = [...groupByDate(results.slice(0, MAX_RESULTS))]

  return (
    <div className="stack">
      <header className="page-header">
        <div>
          <h1>Tìm việc cần làm</h1>
          <p aria-live="polite">
            {!isFiltering
              ? 'Tìm trong tên việc, môn học, mô tả và checklist.'
              : results.length === 0
                ? 'Không có việc nào khớp'
                : results.length > MAX_RESULTS
                  ? `${results.length} việc, đang hiện ${MAX_RESULTS} việc đầu`
                  : `${results.length} việc`}
          </p>
        </div>
      </header>
      <div className="columns columns-end">
        <div className="card task-form search-panel" role="search">
          <div className="search-input">
            <Search />
            <input
              className="input"
              value={filter.text}
              onChange={(event) => change({ text: event.target.value })}
              aria-label="Từ khóa"
              placeholder="Tên việc, môn học, mô tả"
              autoFocus
            />
          </div>
          <div className="task-form-row">
            <SelectField
              label="Trạng thái"
              value={filter.status}
              options={STATUS_OPTIONS}
              onChange={(status) => change({ status })}
            />
            <SelectField
              label="Nhãn"
              value={filter.label}
              options={[{ value: '', label: 'Mọi nhãn' }, ...toLabelOptions(usableLabels)]}
              onChange={(label) => change({ label })}
            />
            <SelectField
              label="Ưu tiên"
              value={filter.priority}
              options={PRIORITY_OPTIONS}
              onChange={(priority) => change({ priority })}
            />
            {isFiltering && (
              <button className="text-button" onClick={() => setFilter(EMPTY_FILTER)}>
                Xóa lọc
              </button>
            )}
          </div>
        </div>
        <div className="stack">
          {results.length === 0 && (
            <p className="card empty empty-bamboo">
              {isFiltering
                ? 'Thử từ khác hoặc xóa bộ lọc'
                : 'Nhập từ khóa hoặc chọn bộ lọc. Gõ không dấu cũng được.'}
            </p>
          )}
          {days.map(([date, dayTasks]) => (
            <TaskList
              key={date}
              title={date.slice(0, 4) === today.slice(0, 4) ? formatDay(date) : formatShort(date)}
              tasks={dayTasks}
              today={today}
              actions={actions}
              onRemove={onRemove}
              aside={
                <button className="text-button" onClick={() => onOpenDay(date)}>
                  Mở ngày
                </button>
              }
            />
          ))}
        </div>
      </div>
    </div>
  )
}
