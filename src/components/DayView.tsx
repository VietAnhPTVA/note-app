import { addDays } from 'date-fns'
import type { TaskActions } from '../hooks/useTasks'
import { fromKey, toKey, weekdayName } from '../lib/date'
import { getOverdue, groupByDate, sortTasks } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { DatePanel } from './DatePanel'
import { PageHeader } from './PageHeader'
import { TaskForm } from './TaskForm'
import { TaskList } from './TaskList'

interface Props {
  date: DateKey
  today: DateKey
  tasks: Task[]
  actions: TaskActions
  onDateChange: (date: DateKey) => void
  onRemove: (task: Task) => void
}

export function DayView({ date, today, tasks, actions, onDateChange, onRemove }: Props) {
  const day = fromKey(date)
  const tomorrow = toKey(addDays(fromKey(today), 1))
  const dayTasks = sortTasks(tasks.filter((task) => task.date === date))
  const openCount = dayTasks.filter((task) => !task.done).length
  const overdue = date === today ? getOverdue(tasks, today) : []
  const listProps = { today, actions, onRemove }

  return (
    <>
      <PageHeader
        title={`${weekdayName(day.getDay())}, ${day.getDate()} tháng ${day.getMonth() + 1}`}
        unit="Ngày"
        onShift={(amount) => onDateChange(toKey(addDays(day, amount)))}
      >
        <button
          className="button"
          aria-pressed={date === today}
          onClick={() => onDateChange(today)}
        >
          Hôm nay
        </button>
        <button
          className="button"
          aria-pressed={date === tomorrow}
          onClick={() => onDateChange(tomorrow)}
        >
          Ngày mai
        </button>
      </PageHeader>

      <div className="day-view">
        <div className="stack">
          <div className="card">
            <TaskForm key={date} date={date} today={today} onSubmit={actions.add} />
          </div>
          {overdue.length > 0 && (
            <TaskList
              {...listProps}
              title="Quá hạn"
              tasks={overdue}
              aside={
                <button
                  className="button"
                  onClick={() =>
                    actions.moveTo(
                      overdue.map((task) => task.id),
                      today,
                    )
                  }
                >
                  Chuyển sang hôm nay
                </button>
              }
            />
          )}
          <TaskList
            {...listProps}
            title="Việc trong ngày"
            tasks={dayTasks}
            aside={
              dayTasks.length > 0 && (
                <p>
                  {openCount === 0
                    ? 'Đã xong hết'
                    : `Còn ${openCount} trên ${dayTasks.length} việc`}
                </p>
              )
            }
          />
        </div>
        <aside className="card day-calendar" aria-label="Chọn ngày">
          <DatePanel
            key={date.slice(0, 7)}
            selected={date}
            today={today}
            openByDate={groupByDate(tasks.filter((task) => !task.done))}
            onSelect={onDateChange}
          />
        </aside>
      </div>
    </>
  )
}
