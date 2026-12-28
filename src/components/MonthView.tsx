import { addMonths, isSameMonth } from 'date-fns'
import { Check, Circle, Plus } from 'lucide-react'
import { useLunar } from '../hooks/useLunar'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse } from '../lib/courses'
import { dragTask, dropOnDate } from '../lib/drag'
import { formatMonth, fromKey, monthGrid, toKey, WEEK_ORDER, weekdayShort } from '../lib/date'
import { findLabel } from '../lib/labels'
import { formatLunar, formatLunarShort, isLunarMain, toLunar } from '../lib/lunar'
import { describeOpen, groupByDate, isPending, sortTasks } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { CalendarGrid } from './CalendarGrid'
import { PageHeader } from './PageHeader'
import { TaskList } from './TaskList'

const MAX_VISIBLE = 3

interface Props {
  date: DateKey
  today: DateKey
  tasks: Task[]
  actions: TaskActions
  onDateChange: (date: DateKey) => void
  onOpenDay: (date: DateKey) => void
  onMoveTask: (taskId: string, date: DateKey) => void
  onRemove: (task: Task) => void
}

export function MonthView({
  date,
  today,
  tasks,
  actions,
  onDateChange,
  onOpenDay,
  onMoveTask,
  onRemove,
}: Props) {
  const { labels, courses } = useWorkspace()
  const showLunar = useLunar()
  const month = fromKey(date)
  const byDate = groupByDate(tasks)
  const monthTasks = tasks.filter((task) => task.date.slice(0, 7) === date.slice(0, 7))

  return (
    <>
      <PageHeader
        title={formatMonth(month)}
        description={describeOpen(monthTasks, today)}
        unit="Tháng"
        onShift={(amount) => onDateChange(toKey(addMonths(month, amount)))}
      >
        <button className="button" onClick={() => onDateChange(today)}>
          Hôm nay
        </button>
      </PageHeader>

      {/* Container query trong index.css chọn một trong hai: lưới đủ tên việc hoặc lịch gọn. */}
      <div className="month">
        <div className="month-wide">
          {WEEK_ORDER.map((day) => (
            <span key={day} className="month-weekday">
              {weekdayShort(day)}
            </span>
          ))}
          {monthGrid(month).map((day) => {
            const key = toKey(day)
            const dayTasks = sortTasks(byDate.get(key) ?? [])
            const visible = dayTasks.slice(
              0,
              dayTasks.length > MAX_VISIBLE ? MAX_VISIBLE - 1 : MAX_VISIBLE,
            )
            const hidden = dayTasks.length - visible.length
            const lunar = showLunar ? toLunar(key) : null
            const openCount = dayTasks.filter((task) => !task.done).length

            return (
              <div
                key={key}
                className="month-day"
                data-outside={!isSameMonth(day, month)}
                {...dropOnDate(key, onMoveTask)}
              >
                {/* Nút phủ kín ô bằng ::after. Việc nằm ngoài nút vì Firefox không kéo được
                    phần tử bên trong button. */}
                <button
                  className="month-number"
                  aria-current={key === today ? 'date' : undefined}
                  aria-label={`Ngày ${day.getDate()} tháng ${day.getMonth() + 1}${lunar ? `, âm lịch ${formatLunar(lunar)}` : ''}, ${dayTasks.length} việc, ${openCount} chưa xong`}
                  onClick={() => onOpenDay(key)}
                >
                  {day.getDate()}
                </button>
                {lunar && (
                  <small className="lunar" data-main={isLunarMain(lunar)}>
                    {formatLunarShort(lunar)}
                  </small>
                )}
                {visible.map((task) => (
                  <span
                    key={task.id}
                    className="month-task"
                    data-done={task.done}
                    data-late={isPending(task, today) && task.date < today}
                    data-color={
                      (findCourse(courses, task.courseId) ?? findLabel(labels, task.label))?.color
                    }
                    title={task.title}
                    onClick={() => onOpenDay(key)}
                    {...dragTask(task)}
                  >
                    {task.done ? <Check /> : <Circle />}
                    <span>{task.title}</span>
                  </span>
                ))}
                {hidden > 0 && <span className="month-more">{hidden} việc khác</span>}
              </div>
            )
          })}
        </div>

        <div className="month-compact">
          <div className="card">
            <CalendarGrid
              month={month}
              selected={date}
              today={today}
              openByDate={groupByDate(tasks.filter((task) => isPending(task, today)))}
              showLunar={showLunar}
              onSelect={onDateChange}
            />
          </div>
          <TaskList
            bamboo
            title={`Ngày ${month.getDate()} tháng ${month.getMonth() + 1}`}
            tasks={sortTasks(byDate.get(date) ?? [])}
            today={today}
            actions={actions}
            onRemove={onRemove}
            aside={
              <button className="button" onClick={() => onOpenDay(date)}>
                <Plus />
                Thêm việc
              </button>
            }
          />
        </div>
      </div>
    </>
  )
}
