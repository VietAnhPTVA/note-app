import { startOfWeek } from 'date-fns'
import { Plus } from 'lucide-react'
import { Fragment, useState, type CSSProperties } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse, formatHours, getLessonHours, getLessons } from '../lib/courses'
import { formatDay, fromKey, shiftDays, toKey, weekdayShort } from '../lib/date'
import { dragTask, dropOnDate } from '../lib/drag'
import { findLabel } from '../lib/labels'
import { getHours, groupByDate, isPending, sortTasks, toHour } from '../lib/tasks'
import type { DateKey, Lesson, Task, TaskInput, TimeKey } from '../types'
import { PageHeader } from './PageHeader'
import { TaskDialog } from './TaskDialog'
import { TaskList } from './TaskList'

interface Props {
  date: DateKey
  today: DateKey
  now: Date
  tasks: Task[]
  actions: TaskActions
  /** `shownDate` là ngày của form, để báo khi việc rơi vào ngày khác. */
  onAdd: (input: TaskInput, shownDate: DateKey) => void
  onDateChange: (date: DateKey) => void
  onOpenDay: (date: DateKey) => void
  onMoveTask: (taskId: string, date: DateKey, time?: TimeKey | null) => void
  onRemove: (task: Task) => void
  onOpenCourse: (courseId: string) => void
}

interface Editing {
  date: DateKey
  time?: TimeKey
  task?: Task
}

const shortDate = (key: DateKey) => `${key.slice(8)}/${key.slice(5, 7)}`

export function WeekView({
  date,
  today,
  now,
  tasks,
  actions,
  onAdd,
  onDateChange,
  onOpenDay,
  onMoveTask,
  onRemove,
  onOpenCourse,
}: Props) {
  const { labels, courses, organization } = useWorkspace()
  const [editing, setEditing] = useState<Editing | null>(null)
  const monday = toKey(startOfWeek(fromKey(date), { weekStartsOn: 1 }))
  const days = Array.from({ length: 7 }, (_, index) => shiftDays(monday, index))
  const weekTasks = tasks.filter((task) => task.date >= days[0] && task.date <= days[6])
  const byDate = groupByDate(sortTasks(weekTasks))
  const lessonsByDate = new Map(
    days.map((day) => [day, organization ? [] : getLessons(courses, day)]),
  )
  const lessons = [...lessonsByDate.values()].flat()
  const lessonCount = lessons.filter((lesson) => !lesson.skipped).length
  const hours = getHours(weekTasks, lessons.flatMap(getLessonHours), days.includes(today) ? now : null)
  const openCount = weekTasks.filter((task) => isPending(task, today)).length

  /** Một ô của lưới: hàng "Cả ngày" khi `hour` là null, còn lại là một giờ. */
  const renderCell = (day: DateKey, hour: number | null) => {
    const time = hour === null ? undefined : `${String(hour).padStart(2, '0')}:00`
    const cellTasks = (byDate.get(day) ?? []).filter(
      (task) => (task.time ? toHour(task.time) : null) === hour,
    )
    const dayLessons = lessonsByDate.get(day) ?? []
    /** Buổi sau bắt đầu ngay trong giờ cuối của buổi trước thì nhường ô đó cho buổi sau. */
    const getRows = (lesson: Lesson) =>
      getLessonHours(lesson).filter(
        (row, index) =>
          index === 0 || !dayLessons.some(({ session }) => toHour(session.start) === row),
      )
    const cellLessons =
      hour === null ? [] : dayLessons.filter((lesson) => getRows(lesson).includes(hour))
    return (
      <div
        key={day}
        className="week-cell"
        data-today={day === today}
        {...dropOnDate(day, (taskId) => {
          // Thả lại đúng ô cũ thì giữ nguyên số phút.
          if (!cellTasks.some((task) => task.id === taskId)) onMoveTask(taskId, day, time ?? null)
        })}
      >
        <button
          className="week-add"
          aria-label={`Thêm việc ${formatDay(day)}${time ? ` lúc ${time}` : ''}`}
          onClick={() => setEditing({ date: day, time })}
        />
        {cellLessons.map((lesson) => {
          const { id, course, session, skipped } = lesson
          const props = {
            'data-color': course.color,
            'data-skipped': skipped,
            'data-last': hour === getRows(lesson).at(-1),
          }
          if (hour !== toHour(session.start)) {
            // Phần kéo dài sang giờ sau chỉ là nền màu, tên môn đã nằm ở ô đầu.
            return <span key={id} className="week-lesson-rest" {...props} />
          }
          return (
            <button
              key={id}
              className="week-lesson"
              title={course.name}
              aria-label={`Mở môn ${course.name}, ${formatHours(session)}${skipped ? ', được nghỉ' : ''}`}
              onClick={() => onOpenCourse(course.id)}
              {...props}
            >
              <strong>{course.name}</strong>
              <span>{formatHours(session)}</span>
              {(skipped || session.room) && <span>{skipped ? 'Được nghỉ' : session.room}</span>}
            </button>
          )
        })}
        {cellTasks.map((task) => (
          <div
            key={task.id}
            className="week-task"
            data-done={task.done}
            data-color={
              (findCourse(courses, task.courseId) ?? findLabel(labels, task.label))?.color
            }
            {...dragTask(task)}
          >
            <input
              type="checkbox"
              className="checkbox"
              aria-label={task.title}
              checked={task.done}
              onChange={(event) => actions.setDone(task, event.target.checked)}
            />
            <button
              disabled={task.done}
              title={task.title}
              aria-label={`Sửa: ${task.title}`}
              onClick={() => setEditing({ date: task.date, task })}
            >
              <span>{task.title}</span>
              {task.time && <time>{task.time}</time>}
            </button>
          </div>
        ))}
        {day === today && hour === now.getHours() && (
          <span
            className="timeline-now"
            style={{ '--minute': now.getMinutes() } as CSSProperties}
            aria-hidden="true"
          />
        )}
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title={`Tuần ${shortDate(days[0])} đến ${shortDate(days[6])}`}
        description={
          (lessonCount > 0 ? `${lessonCount} buổi học · ` : '') +
          (weekTasks.length === 0
            ? 'Chưa có việc nào'
            : openCount === 0
              ? 'Không còn việc nào cần xử lý'
              : `Còn ${openCount} trên ${weekTasks.length} việc`)
        }
        unit="Tuần"
        onShift={(amount) => onDateChange(shiftDays(date, amount * 7))}
      >
        <button
          className="button"
          aria-pressed={days.includes(today)}
          onClick={() => onDateChange(today)}
        >
          Tuần này
        </button>
      </PageHeader>

      {/* Container query trong index.css chọn một trong hai: lưới giờ hoặc danh sách theo ngày. */}
      <div className="week">
        <div className="week-grid">
          <span className="week-head" />
          {days.map((day) => (
            <button
              key={day}
              className="week-head"
              aria-label={`Mở ${formatDay(day)}`}
              aria-current={day === today ? 'date' : undefined}
              onClick={() => onOpenDay(day)}
            >
              {weekdayShort(fromKey(day).getDay())}
              <strong>{Number(day.slice(8))}</strong>
            </button>
          ))}
          <span className="week-label">Cả ngày</span>
          {days.map((day) => renderCell(day, null))}
          {hours.map((hour) => (
            <Fragment key={hour}>
              <span className="week-label">{String(hour).padStart(2, '0')}:00</span>
              {days.map((day) => renderCell(day, hour))}
            </Fragment>
          ))}
        </div>

        <div className="week-list stack">
          {days.map((day) => (
            <TaskList
              key={day}
              title={formatDay(day)}
              tasks={byDate.get(day) ?? []}
              lessons={lessonsByDate.get(day)}
              onOpenCourse={onOpenCourse}
              emptyText="Chưa có việc nào"
              today={today}
              actions={actions}
              onRemove={onRemove}
              aside={
                <button
                  className="text-button"
                  aria-label={`Thêm việc vào ${formatDay(day)}`}
                  onClick={() => setEditing({ date: day })}
                >
                  <Plus />
                  Thêm việc
                </button>
              }
            />
          ))}
        </div>
      </div>

      {editing && (
        <TaskDialog
          {...editing}
          today={today}
          onClose={() => setEditing(null)}
          onSubmit={(input, scope) => {
            if (editing.task) actions.update(editing.task, input, scope)
            else onAdd(input, editing.date)
            setEditing(null)
          }}
        />
      )}
    </>
  )
}
