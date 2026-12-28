import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useLunar } from '../hooks/useLunar'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useOffline } from '../hooks/useOffline'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { getLessons } from '../lib/courses'
import { toTime } from '../lib/date'
import {
  EMPTY_TASK,
  getNextTask,
  getOverdue,
  getReviewTasks,
  groupByDate,
  isPending,
  sortTasks,
} from '../lib/tasks'
import type { DateKey, Task, TaskInput, TimeKey } from '../types'
import { DatePanel } from './DatePanel'
import { DayHero } from './DayHero'
import { DayNote } from './DayNote'
import { InstallCard } from './InstallCard'
import { NextTask } from './NextTask'
import { OverdueTasks } from './OverdueTasks'
import { ReviewCard } from './ReviewCard'
import { Sheet } from './Sheet'
import { TaskForm, type TaskFormHandle } from './TaskForm'
import { TaskItem } from './TaskItem'
import { TaskList } from './TaskList'
import { Timeline } from './Timeline'
import { UpcomingTasks } from './UpcomingTasks'

const WIDE_HEIGHTS = { today: 180, other: 140 }
const NARROW_HEIGHTS = { today: 138, other: 98 }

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
  onMoveToToday: (tasks: Task[]) => void
  onRemove: (task: Task) => void
  /** Không có ở nhóm. Việc nhóm giao cho mình đã hiện ở trang Ngày cá nhân, bấm Làm ngay từ đó. */
  onStart?: (task: Task) => void
  onSaveError: (error?: Error) => void
  onOpenCourse: (courseId: string) => void
  /** null là đã tắt dọn dẹp công việc cuối ngày. */
  reviewTime: TimeKey | null
  onOpenReview: () => void
  onInstall: () => void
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
  onMoveToToday,
  onRemove,
  onStart,
  onSaveError,
  onOpenCourse,
  reviewTime,
  onOpenReview,
  onInstall,
}: Props) {
  const formRef = useRef<TaskFormHandle>(null)
  const [adding, setAdding] = useState(false)
  // Lỡ đóng bảng thêm việc thì mở lại vẫn còn câu đang gõ.
  const [draftTitle, setDraftTitle] = useState('')
  // Điện thoại thêm việc và mở việc bằng bảng trượt, nên cách bấm khác hẳn chứ không chỉ khác hình.
  const isWide = useMediaQuery('(min-width: 64rem)')
  // Danh sách và trục giờ chưa tách hai cột thì cột chính dài hơn hẳn, nên ghi chú sang cột phụ.
  const isExtraWide = useMediaQuery('(min-width: 96rem)')
  const offline = useOffline()
  const showLunar = useLunar()
  const { organization, courses } = useWorkspace()
  const lessons = getLessons(organization ? [] : courses, date)
  const isToday = date === today
  const dayTasks = sortTasks(tasks.filter((task) => task.date === date))
  const nextTask = getNextTask(dayTasks, isToday ? toTime(now) : null)
  const overdue = isToday ? getOverdue(tasks, today) : []
  const canReview =
    !offline && isToday && !organization && reviewTime !== null && toTime(now) >= reviewTime
  const reviewTasks = canReview ? getReviewTasks(tasks, today) : []
  const reviewToday = reviewTasks.filter((task) => task.date === today).length
  const listProps = { today, actions, onRemove, onMoveTask, onStart }

  const next = (
    <NextTask
      date={date}
      today={today}
      now={now}
      task={nextTask}
      total={dayTasks.length}
      onDone={(task) => actions.setDone(task, true)}
      onStart={onStart}
      onAdd={(title, time) => onAdd({ ...EMPTY_TASK, title, date, time }, date)}
    >
      {nextTask && (
        <ul>
          <TaskItem key={nextTask.id} {...listProps} task={nextTask} />
        </ul>
      )}
    </NextTask>
  )
  const hero = (
    <DayHero
      date={date}
      today={today}
      now={now}
      tasks={tasks}
      lessonCount={lessons.filter((lesson) => !lesson.skipped).length}
      heights={isWide ? WIDE_HEIGHTS : NARROW_HEIGHTS}
      onDateChange={onDateChange}
    >
      {isWide && next}
    </DayHero>
  )
  const notices = (
    <>
      {reviewTasks.length > 0 && (
        <ReviewCard
          todayCount={reviewToday}
          overdueCount={reviewTasks.length - reviewToday}
          hasGroupTasks={dayTasks.some((task) => task.organizationId && !task.done)}
          onOpen={onOpenReview}
        />
      )}
      {overdue.length > 0 && (
        <OverdueTasks
          tasks={overdue}
          today={today}
          actions={actions}
          isWide={isWide}
          onRemove={onRemove}
          onMoveToToday={onMoveToToday}
        />
      )}
    </>
  )
  const upcoming = (
    <UpcomingTasks
      tasks={tasks}
      date={date}
      today={today}
      hideEmpty={!isWide}
      onOpenDay={onDateChange}
      onMoveTask={onMoveTask}
    />
  )
  // Ghi chú là của riêng từng người, nên không hiện ở không gian chung của tổ chức.
  const note = !organization && <DayNote key={date} date={date} onSaveError={onSaveError} />

  if (!isWide) {
    const rest = dayTasks.filter((task) => !task.done && task !== nextTask)
    const timed = rest.filter((task) => task.time)
    const untimed = rest.filter((task) => !task.time)
    const done = dayTasks.filter((task) => task.done)
    return (
      <>
        {hero}
        <div className="day-narrow">
          {next}
          {notices}
          <InstallCard onInstall={onInstall} />
          {timed.length + lessons.length > 0 && (
            <Timeline
              {...listProps}
              title={isToday ? 'Còn lại trong ngày' : undefined}
              tasks={timed}
              lessons={lessons}
              onOpenCourse={onOpenCourse}
              now={null}
              onPickTime={() => setAdding(true)}
            />
          )}
          {untimed.length > 0 && (
            <TaskList {...listProps} title="Việc không đặt giờ" tasks={untimed} />
          )}
          {done.length > 0 && (
            <details className="done-tasks">
              <summary>Đã xong {done.length} việc</summary>
              <ul className="task-list">
                {done.map((task) => (
                  <TaskItem key={task.id} {...listProps} task={task} />
                ))}
              </ul>
            </details>
          )}
          {upcoming}
          {note}
        </div>
        {/* Mất mạng thì không thêm được việc, nhường chỗ cho danh sách. */}
        {!offline && (
          <div className="add-dock">
            <button aria-label="Thêm việc" onClick={() => setAdding(true)}>
              {draftTitle || 'Thêm việc, ví dụ: 7h tối đi ăn'}
              <Plus />
            </button>
          </div>
        )}
        {adding && (
          <Sheet title="Thêm việc" onClose={() => setAdding(false)}>
            <TaskForm
              date={date}
              today={today}
              defaultTitle={draftTitle}
              autoFocus
              onTitleChange={setDraftTitle}
              onSubmit={(input) => {
                onAdd(input, date)
                setAdding(false)
              }}
            />
          </Sheet>
        )}
      </>
    )
  }

  return (
    <>
      {hero}
      {notices}
      <div className="day-view">
        {/* Container query trong index.css tách danh sách và trục giờ thành hai cột khi đủ rộng. */}
        <div className="day-main">
          <div className="day-columns">
            <section className="card day-form" aria-label="Thêm việc" data-offline={offline}>
              <TaskForm
                key={date}
                ref={formRef}
                date={date}
                today={today}
                collapsible
                onSubmit={(input) => onAdd(input, date)}
              />
            </section>
            <TaskList
              {...listProps}
              title="Việc không đặt giờ"
              tasks={dayTasks.filter((task) => !task.time)}
              emptyText="Việc thêm mà không chọn giờ sẽ hiển thị ở đây"
            />
            <Timeline
              {...listProps}
              tasks={dayTasks.filter((task) => task.time)}
              lessons={lessons}
              onOpenCourse={onOpenCourse}
              now={isToday ? now : null}
              onPickTime={(time) => formRef.current?.startAt(time)}
            />
            {isExtraWide && note}
          </div>
        </div>
        <aside className="stack">
          <div className="card day-calendar">
            <DatePanel
              key={date.slice(0, 7)}
              selected={date}
              today={today}
              openByDate={groupByDate(tasks.filter((task) => isPending(task, today)))}
              showLunar={showLunar}
              onSelect={onDateChange}
              onMoveTask={onMoveTask}
            />
            <p className="hint drag-hint">Kéo một việc thả vào ngày khác để dời lịch.</p>
          </div>
          {upcoming}
          {!isExtraWide && note}
        </aside>
      </div>
    </>
  )
}
