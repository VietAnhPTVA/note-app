import { ChevronDown } from 'lucide-react'
import type { CourseActions } from '../hooks/useCourses'
import { formatHours, formatSession, getNextLessons } from '../lib/courses'
import { formatRelative, formatShort } from '../lib/date'
import type { Course, DateKey } from '../types'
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
  onAddTask: (isExam: boolean) => void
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
  onAddTask,
}: Props) {
  const lessons = getNextLessons(course, now, UPCOMING_LESSONS)
  const next = lessons.find((lesson) => !lesson.skipped)
  const hasEnded = course.endDate < today

  return (
    <li>
      <button className="idea-trigger" aria-expanded={open} onClick={onToggle}>
        <ChevronDown />
        <span className="member-text">
          <strong className="break-anywhere">
            <LabelDot color={course.color} />
            {course.name}
          </strong>
          <span className="break-anywhere">
            {course.sessions.map(formatSession).join(' · ') || 'Chưa có buổi học'}
          </span>
          <span className="task-meta">
            {course.code && <span>{course.code}</span>}
            {hasEnded && <span>Đã kết thúc</span>}
            {next && (
              <span>
                Buổi tới: {formatRelative(next.date, today)}, {next.session.start}
              </span>
            )}
            {deadlineCount > 0 && <span>{deadlineCount} deadline</span>}
          </span>
        </span>
      </button>

      {open && (
        <div className="idea-details">
          <p>
            {course.teacher && `Giảng viên: ${course.teacher}\n`}
            Học từ {formatShort(course.startDate)} đến {formatShort(course.endDate)}
          </p>
          {lessons.length > 0 && (
            <>
              <h3>Buổi học sắp tới</h3>
              <ul>
                {lessons.map((lesson) => (
                  <li key={lesson.id} className="course-lesson" data-skipped={lesson.skipped}>
                    <span>
                      {formatRelative(lesson.date, today)}, {formatHours(lesson.session)}
                    </span>
                    {lesson.skipped && <small>Được nghỉ</small>}
                    <button
                      className="text-button"
                      aria-label={`${lesson.skipped ? 'Học lại' : 'Cho nghỉ'}: ${course.name}, ${formatRelative(lesson.date, today)}`}
                      onClick={() => actions.setSkipped(lesson, !lesson.skipped)}
                    >
                      {lesson.skipped ? 'Học lại' : 'Nghỉ buổi này'}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="idea-foot">
            <div className="course-add">
              <button className="button" onClick={() => onAddTask(false)}>
                Thêm deadline
              </button>
              <button className="button" onClick={() => onAddTask(true)}>
                Thêm lịch thi
              </button>
            </div>
            <div className="form-actions">
              <button className="button button-danger-text" onClick={onRemove}>
                Xóa
              </button>
              <button className="button" onClick={onEdit}>
                Sửa
              </button>
            </div>
          </div>
        </div>
      )}
    </li>
  )
}
