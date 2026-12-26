import { Flag, Repeat } from 'lucide-react'
import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse } from '../lib/courses'
import { countDays, formatCountdown, fromKey, weekdayName } from '../lib/date'
import { getRepeatName, PRIORITY_NAMES } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { LabelDot } from './LabelDot'
import { TaskDetails } from './TaskDetails'

/** Còn chừng này ngày thì đổi màu để chú ý. */
const URGENT_DAYS = 3

interface Props {
  task: Task
  today: DateKey
  actions: TaskActions
  onOpen: () => void
}

/** Một dòng kỳ thi hoặc deadline. Hai loại chung một khung để so ngày với nhau. */
export function StudyItem({ task, today, actions, onOpen }: Props) {
  const { courses } = useWorkspace()
  const { title, date, time, exam, done, priority, repeat } = task
  const course = findCourse(courses, task.courseId)
  const day = fromKey(date)

  return (
    <li className="study-item" data-done={done}>
      <div className="study-row">
        <button className="study-main" disabled={done} onClick={onOpen}>
          <span className="study-date">
            <strong>{day.getDate()}</strong>
            <small>Thg {day.getMonth() + 1}</small>
          </span>
          <span className="study-text">
            <strong>{title}</strong>
            <span className="study-facts">
              {exam && <span className="study-tag">Thi</span>}
              <span>{[weekdayName(day.getDay()), time].filter(Boolean).join(', ')}</span>
              {exam?.room && <span>Phòng {exam.room}</span>}
              {exam?.seat && <span>SBD {exam.seat}</span>}
              {!exam && course && (
                <span>
                  <LabelDot color={course.color} />
                  {course.name}
                </span>
              )}
              {priority !== 'normal' && (
                <span data-priority={priority}>
                  <Flag />
                  {PRIORITY_NAMES[priority]}
                </span>
              )}
              {repeat && (
                <span>
                  <Repeat />
                  {getRepeatName(repeat)}
                </span>
              )}
            </span>
          </span>
          {!done && (
            <span className="study-count" data-urgent={countDays(date, today) <= URGENT_DAYS}>
              {formatCountdown(date, today)}
            </span>
          )}
        </button>
        <label className="study-check">
          <input
            type="checkbox"
            className="checkbox"
            aria-label={title}
            checked={done}
            onChange={(event) => actions.setDone(task, event.target.checked)}
          />
        </label>
      </div>
      <TaskDetails task={task} actions={actions} />
    </li>
  )
}
