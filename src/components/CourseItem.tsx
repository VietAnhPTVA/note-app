import { ChevronDown } from 'lucide-react'
import type { CourseActions } from '../hooks/useCourses'
import { formatHours, getNextLessons } from '../lib/courses'
import { formatRelative, formatShort, weekdayName } from '../lib/date'
import type { Course, DateKey } from '../types'
import { Facts } from './Facts'
import { LabelDot } from './LabelDot'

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
    <li>
      <button className="idea-trigger course-trigger" aria-expanded={open} onClick={onToggle}>
        <ChevronDown />
        <span className="member-text">
          <strong className="break-anywhere">
            <LabelDot color={course.color} />
            {course.name}
          </strong>
          {course.sessions.length === 0 && <span>Chưa có buổi học</span>}
          {course.sessions.map((session) => (
            <span key={session.id} className="course-session">
              <span>{weekdayName(session.day)}</span>
              <span>{formatHours(session)}</span>
              {session.room && <span className="break-anywhere">Phòng {session.room}</span>}
            </span>
          ))}
          {!open && next && (
            <span className="course-next">
              Buổi tới: {formatRelative(next.date, today)}, {next.session.start}
            </span>
          )}
        </span>
        {deadlineCount > 0 && <span className="badge">{deadlineCount} deadline</span>}
        {hasEnded && <span className="badge">Đã kết thúc</span>}
      </button>

      {open && (
        <div className="course-details">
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
                      aria-label={`${lesson.skipped ? 'Học lại' : 'Cho nghỉ'}: ${course.name}, ${formatRelative(lesson.date, today)}`}
                      onClick={() => actions.setSkipped(lesson, !lesson.skipped)}
                    >
                      {lesson.skipped ? 'Học lại' : 'Cho nghỉ'}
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
