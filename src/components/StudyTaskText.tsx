import { differenceInCalendarDays } from 'date-fns'
import { Flag, Repeat } from 'lucide-react'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse } from '../lib/courses'
import { formatCountdown, formatDay, fromKey } from '../lib/date'
import { PRIORITY_NAMES, REPEAT_NAMES } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { Facts } from './Facts'
import { LabelDot } from './LabelDot'

/** Còn chừng này ngày thì đổi màu để chú ý. */
const URGENT_DAYS = 3

interface Props {
  task: Task
  today: DateKey
}

/** Nội dung một dòng lịch thi, deadline: đủ ngày giờ và phòng thi mà không cần mở ra. */
export function StudyTaskText({ task, today }: Props) {
  const { courses } = useWorkspace()
  const course = findCourse(courses, task.courseId)
  const { date, time, exam } = task
  const isUrgent = differenceInCalendarDays(fromKey(date), fromKey(today)) <= URGENT_DAYS

  return (
    <span className="task-text study-text">
      <span className="study-head">
        <span className="task-title">{task.title}</span>
        {!task.done && (
          <span className="badge" data-urgent={isUrgent}>
            {formatCountdown(date, today)}
          </span>
        )}
      </span>
      <span className="study-when">{[time, formatDay(date)].filter(Boolean).join(', ')}</span>
      {exam && (
        <Facts
          items={[
            { label: 'Phòng thi', value: exam.room },
            { label: 'Số báo danh', value: exam.seat },
            { label: 'Làm bài', value: exam.duration && `${exam.duration} phút` },
          ]}
        />
      )}
      {(course || task.repeat || task.priority !== 'normal') && (
        <span className="task-meta">
          {course && (
            <span className="study-course">
              <LabelDot color={course.color} />
              {course.name}
            </span>
          )}
          {task.priority !== 'normal' && (
            <span data-priority={task.priority}>
              <Flag />
              {PRIORITY_NAMES[task.priority]}
            </span>
          )}
          {task.repeat && (
            <span>
              <Repeat />
              {REPEAT_NAMES[task.repeat]}
            </span>
          )}
        </span>
      )}
    </span>
  )
}
