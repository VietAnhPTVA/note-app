import { formatHours } from '../lib/courses'
import type { Lesson } from '../types'
import { LabelDot } from './LabelDot'

interface Props {
  lessons: Lesson[]
  onOpenCourse: (courseId: string) => void
}

/** Buổi học trong một ngày. Khác với việc, buổi học không có ô tick. */
export function LessonList({ lessons, onOpenCourse }: Props) {
  if (lessons.length === 0) return null
  return (
    <ul className="lesson-list">
      {lessons.map(({ id, course, session, skipped }) => (
        <li key={id}>
          <button
            className="lesson"
            data-color={course.color}
            data-skipped={skipped}
            aria-label={`Mở môn ${course.name}, ${formatHours(session)}${skipped ? ', được nghỉ' : ''}`}
            onClick={() => onOpenCourse(course.id)}
          >
            <span className="task-text">
              <span className="lesson-name">{course.name}</span>
              <span className="task-meta">
                <span>
                  <LabelDot color={course.color} />
                  {skipped ? 'Được nghỉ' : 'Buổi học'}
                </span>
                {session.room && <span>Phòng {session.room}</span>}
                {course.teacher && <span>{course.teacher}</span>}
              </span>
            </span>
            <span className="task-time">{formatHours(session)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
