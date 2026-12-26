import { useId, useRef } from 'react'
import { useOffline } from '../hooks/useOffline'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { getLessons } from '../lib/courses'
import { formatDay, shiftDays, toTime } from '../lib/date'
import { getOverdue, getReviewTasks, groupByDate, isPending, sortTasks } from '../lib/tasks'
import type { DateKey, Task, TaskInput, TimeKey } from '../types'
import { DatePanel } from './DatePanel'
import { DayNote } from './DayNote'
import { DayOverview } from './DayOverview'
import { PageHeader } from './PageHeader'
import { ReviewCard } from './ReviewCard'
import { TaskForm, type TaskFormHandle } from './TaskForm'
import { TaskList } from './TaskList'
import { Timeline } from './Timeline'
import { UpcomingTasks } from './UpcomingTasks'

interface Props {
  date: DateKey
  today: DateKey
  now: Date
  tasks: Task[]
  actions: TaskActions
  /** `shownDate` là ngày của form, để báo khi việc rơi vào ngày khác. */
  onAdd: (input: TaskInput, shownDate: DateKey) => void
  onDateChange: (date: DateKey) => void
  onMoveTask: (taskId: string, date: DateKey) => void
  onRemove: (task: Task) => void
  onSaveError: () => void
  onOpenCourse: (courseId: string) => void
  /** null là đã tắt dọn dẹp công việc cuối ngày. */
  reviewTime: TimeKey | null
  onOpenReview: () => void
}

export function DayView({
  date,
  today,
  now,
  tasks,
  actions,
  onAdd,
  onDateChange,
  onMoveTask,
  onRemove,
  onSaveError,
  onOpenCourse,
  reviewTime,
  onOpenReview,
}: Props) {
  const formHeadingId = useId()
  const formRef = useRef<TaskFormHandle>(null)
  const offline = useOffline()
  const { organization, courses } = useWorkspace()
  const spaceCourses = organization ? [] : courses
  const lessons = getLessons(spaceCourses, date)
  const lessonCount = lessons.filter((lesson) => !lesson.skipped).length
  const tomorrow = shiftDays(today, 1)
  const dayTasks = sortTasks(tasks.filter((task) => task.date === date))
  const openCount = dayTasks.filter((task) => !task.done).length
  const overdue = date === today ? getOverdue(tasks, today) : []
  const canReview =
    !offline &&
    date === today && !organization && reviewTime !== null && toTime(now) >= reviewTime
  const reviewCount = canReview ? getReviewTasks(tasks, today).length : 0
  const listProps = { today, actions, onRemove }

  return (
    <>
      <PageHeader
        title={`${formatDay(date)}, ${date.slice(0, 4)}`}
        description={
          (lessonCount > 0 ? `${lessonCount} buổi học · ` : '') +
          (dayTasks.length === 0
            ? 'Chưa có việc nào'
            : openCount === 0
              ? 'Đã xong hết'
              : `Còn ${openCount} trên ${dayTasks.length} việc`)
        }
        unit="Ngày"
        onShift={(amount) => onDateChange(shiftDays(date, amount))}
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

      {reviewCount > 0 && <ReviewCard count={reviewCount} onOpen={onOpenReview} />}

      <DayOverview
        now={now}
        today={today}
        tasks={tasks}
        lessons={getLessons(spaceCourses, today).filter((lesson) => !lesson.skipped)}
        onOpenDay={onDateChange}
      />

      <div className="day-view">
        {/* Container query trong index.css tách danh sách và trục giờ thành hai cột khi đủ rộng. */}
        <div className="day-main">
          <div className="day-columns">
            <section
              className="card day-form"
              aria-labelledby={formHeadingId}
              data-offline={offline}
            >
              <div className="card-head">
                <h2 id={formHeadingId}>Thêm những việc cần làm</h2>
              </div>
              <TaskForm
                key={date}
                ref={formRef}
                date={date}
                today={today}
                onSubmit={(input) => onAdd(input, date)}
              />
            </section>
            <div className="stack">
              {overdue.length > 0 && (
                <TaskList
                  {...listProps}
                  title="Quá hạn"
                  tasks={overdue}
                  aside={
                    <button className="button" onClick={() => actions.moveTo(overdue, { date: today })}>
                      Chuyển sang hôm nay
                    </button>
                  }
                />
              )}
              <TaskList
                {...listProps}
                title="Việc không đặt giờ"
                tasks={dayTasks.filter((task) => !task.time)}
                emptyText="Việc thêm mà không chọn giờ sẽ nằm ở đây"
              />
            </div>
            <Timeline
              {...listProps}
              tasks={dayTasks.filter((task) => task.time)}
              lessons={lessons}
              onOpenCourse={onOpenCourse}
              now={date === today ? now : null}
              onPickTime={(time) => formRef.current?.startAt(time)}
            />
            {/* Ghi chú là của riêng từng người, nên không hiện ở không gian chung của tổ chức. */}
            {!organization && <DayNote key={date} date={date} onSaveError={onSaveError} />}
          </div>
        </div>
        <aside className="stack">
          <div className="card day-calendar">
            <DatePanel
              key={date.slice(0, 7)}
              selected={date}
              today={today}
              openByDate={groupByDate(tasks.filter((task) => isPending(task, today)))}
              onSelect={onDateChange}
              onMoveTask={onMoveTask}
            />
            <p className="hint drag-hint">Kéo một việc thả vào ngày khác để dời lịch.</p>
          </div>
          <UpcomingTasks
            tasks={tasks}
            today={today}
            onOpenDay={onDateChange}
            onMoveTask={onMoveTask}
          />
        </aside>
      </div>
    </>
  )
}
