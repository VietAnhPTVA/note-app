import { ChevronDown } from 'lucide-react'
import type { CourseActions } from '../hooks/useCourses'
import { formatHours, getNextLessons } from '../lib/courses'
import { formatRelative, formatShort, weekdayName } from '../lib/date'
import type { Course, DateKey } from '../types'
import { Facts } from './Facts'

const UPCOMING_LESSONS = 4

interface Props {
  course: Course
  open: boolean
  today: DateKey
  now: Date
  /** Số deadline chưa xong. */
  deadlineCount: number
  actions: CourseActions
  onToggle: () => void
  onEdit: () => void
  onRemove: () => void
}

export function CourseItem({
  course,
  open,
  today,
  now,
  deadlineCount,
  actions,
  onToggle,
  onEdit,
  onRemove,
}: Props) {
  const lessons = getNextLessons(course, now, UPCOMING_LESSONS)
  const next = lessons.find((lesson) => !lesson.skipped)
  const hasEnded = course.endDate < today

  return (
    <li className="card course" data-color={course.color}>
      <button className="course-trigger" aria-expanded={open} onClick={onToggle}>
        <span className="course-text">
          <strong>{course.name}</strong>
          {hasEnded ? (
            <span>Đã kết thúc</span>
          ) : next ? (
            <span className="study-facts">
              <span>
                {formatRelative(next.date, today)}, {next.session.start}
              </span>
              {next.session.room && <span>Phòng {next.session.room}</span>}
            </span>
          ) : (
            <span>Chưa có buổi học sắp tới</span>
          )}
        </span>
        {deadlineCount > 0 && <span className="badge">{deadlineCount} deadline</span>}
        <ChevronDown />
      </button>

      {open && (
        <div className="course-details">
          {course.sessions.length > 0 && (
            <ul className="course-sessions">
              {course.sessions.map((session) => (
                <li key={session.id}>
                  <strong>{weekdayName(session.day)}</strong>
                  <span>{formatHours(session)}</span>
                  {session.room && <span>Phòng {session.room}</span>}
                </li>
              ))}
            </ul>
          )}
          <Facts
            items={[
              { label: 'Mã môn, lớp', value: course.code },
              { label: 'Giảng viên', value: course.teacher },
              {
                label: 'Thời gian học',
                value: `${formatShort(course.startDate)} đến ${formatShort(course.endDate)}`,
              },
            ]}
          />
          {lessons.length > 0 && (
            <>
              <h3>Buổi học sắp tới</h3>
              <ul className="course-lessons">
                {lessons.map((lesson) => (
                  <li key={lesson.id} data-skipped={lesson.skipped}>
                    <span>
                      <strong>{formatRelative(lesson.date, today)}</strong>
                      <span>{formatHours(lesson.session)}</span>
                      {lesson.skipped && <span className="badge">Được nghỉ</span>}
                    </span>
                    <button
                      className="button"
                      aria-label={`${lesson.skipped ? 'Học lại' : 'Nghỉ buổi này'}: ${course.name}, ${formatRelative(lesson.date, today)}`}
                      onClick={() => actions.setSkipped(lesson, !lesson.skipped)}
                    >
                      {lesson.skipped ? 'Học lại' : 'Nghỉ buổi này'}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="form-actions">
            <button className="button button-danger-text" onClick={onRemove}>
              Xóa môn
            </button>
            <button className="button" onClick={onEdit}>
              Sửa môn
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
