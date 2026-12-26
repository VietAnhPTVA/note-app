import { addYears, isSameMonth } from 'date-fns'
import { fromKey, monthGrid, toKey } from '../lib/date'
import { describeOpen, groupByDate, isPending } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { PageHeader } from './PageHeader'

interface Props {
  date: DateKey
  today: DateKey
  tasks: Task[]
  onDateChange: (date: DateKey) => void
  onOpenMonth: (date: DateKey) => void
}

/** 0: không có việc, 1 đến 3: ít đến nhiều. */
const loadLevel = (count: number) => (count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : 3)

export function YearView({ date, today, tasks, onDateChange, onOpenMonth }: Props) {
  const selected = fromKey(date)
  const year = selected.getFullYear()
  const yearTasks = tasks.filter((task) => task.date.startsWith(`${year}-`))
  const openByDate = groupByDate(tasks.filter((task) => isPending(task, today)))

  return (
    <>
      <PageHeader
        title={`Năm ${year}`}
        description={describeOpen(yearTasks, today)}
        unit="Năm"
        onShift={(amount) => onDateChange(toKey(addYears(selected, amount)))}
      >
        <button className="button" onClick={() => onDateChange(today)}>
          Năm nay
        </button>
      </PageHeader>
      <p className="legend">
        <span className="legend-title">Ngày còn việc chưa xong:</span>
        <span data-level={1}>1-2 việc</span>
        <span data-level={2}>3-4 việc</span>
        <span data-level={3}>5 việc trở lên</span>
      </p>
      <div className="year-grid">
        {Array.from({ length: 12 }, (_, index) => {
          const month = new Date(year, index, 1)
          const days = monthGrid(month)
          const openCount = days
            .filter((day) => isSameMonth(day, month))
            .reduce((total, day) => total + (openByDate.get(toKey(day))?.length ?? 0), 0)

          return (
            <button
              key={index}
              className="card year-month"
              aria-label={`Tháng ${index + 1}, ${openCount} việc chưa xong`}
              onClick={() => onOpenMonth(toKey(month))}
            >
              <span className="year-month-head">
                <strong>Tháng {index + 1}</strong>
                {openCount > 0 && <span>{openCount} việc</span>}
              </span>
              <span className="year-days">
                {days.map((day) => {
                  const key = toKey(day)
                  if (!isSameMonth(day, month)) return <span key={key} />
                  return (
                    <span
                      key={key}
                      data-level={loadLevel(openByDate.get(key)?.length ?? 0)}
                      data-today={key === today}
                    >
                      {day.getDate()}
                    </span>
                  )
                })}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
