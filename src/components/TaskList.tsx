import { useId, useRef, type ReactNode } from 'react'
import type { TaskActions } from '../hooks/useTasks'
import type { DateKey, Lesson, Task } from '../types'
import { LessonList } from './LessonList'
import { TaskItem } from './TaskItem'

interface Props {
  title: string
  tasks: Task[]
  emptyText?: string
  /** Hiện khóm tre khi chưa có việc, cho danh sách chính của trang. */
  bamboo?: boolean
  today: DateKey
  actions: TaskActions
  onRemove: (task: Task) => void
  onMoveTask?: (taskId: string, date: DateKey) => void
  onStart?: (task: Task) => void
  /** Nội dung bên phải tiêu đề: số đếm hoặc nút. */
  aside?: ReactNode
  /** Buổi học của ngày, nằm trên danh sách việc. */
  lessons?: Lesson[]
  onOpenCourse?: (courseId: string) => void
}

export function TaskList({
  title,
  tasks,
  emptyText = 'Chưa có việc nào trong ngày này',
  bamboo,
  today,
  actions,
  onRemove,
  onMoveTask,
  onStart,
  aside,
  lessons = [],
  onOpenCourse = () => {},
}: Props) {
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)

  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>
          {title}
        </h2>
        {aside}
      </div>
      <LessonList lessons={lessons} onOpenCourse={onOpenCourse} />
      {tasks.length > 0 ? (
        <ul className="task-list">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              today={today}
              actions={actions}
              onMoveTask={onMoveTask}
              onStart={onStart}
              onRemove={(removed) => {
                onRemove(removed)
                // Nút vừa bấm biến mất cùng dòng, nên đưa focus về tiêu đề thay vì rơi về body.
                headingRef.current?.focus()
              }}
            />
          ))}
        </ul>
      ) : (
        lessons.length === 0 && <p className={bamboo ? 'empty empty-bamboo' : 'empty'}>{emptyText}</p>
      )}
    </section>
  )
}
