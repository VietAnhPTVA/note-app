import type { TaskActions } from '../hooks/useTasks'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse } from '../lib/courses'
import { countDays, formatDay } from '../lib/date'
import type { DateKey, Task } from '../types'
import { Facts } from './Facts'
import { TaskDetails } from './TaskDetails'

interface Props {
  task: Task
  today: DateKey
  actions: TaskActions
  onOpen: () => void
  onDone: () => void
}

/** Kỳ thi hoặc deadline gần nhất, đủ thông tin mà không cần mở ra. */
export function StudyNext({ task, today, actions, onOpen, onDone }: Props) {
  const { courses } = useWorkspace()
  const { title, date, time, exam } = task
  const course = findCourse(courses, task.courseId)
  const days = countDays(date, today)

  return (
    <article className="study-next" aria-label={`Gần nhất: ${title}`}>
      <button className="study-next-main" onClick={onOpen}>
        <span>
          <small>
            Gần nhất · {exam ? 'Lịch thi' : 'Deadline'} {course?.name}
          </small>
          <strong>{title}</strong>
        </span>
        <span className="study-next-count">
          {days === 0 ? (
            <strong>Hôm nay</strong>
          ) : (
            <>
              <strong>{Math.abs(days)}</strong>
              <small>{days > 0 ? 'ngày nữa' : 'ngày quá hạn'}</small>
            </>
          )}
        </span>
      </button>
      <Facts
        items={[
          {
            label: exam ? 'Giờ thi' : 'Hạn nộp',
            value: [time, formatDay(date)].filter(Boolean).join(', '),
          },
          { label: 'Phòng', value: exam?.room },
          { label: 'Số báo danh', value: exam?.seat },
          { label: 'Làm bài', value: exam?.duration && `${exam.duration} phút` },
        ]}
      />
      <TaskDetails task={task} actions={actions} />
      <label className="study-next-done">
        <input
          type="checkbox"
          className="checkbox"
          aria-label={title}
          checked={false}
          onChange={() => {
            actions.setDone(task, true)
            onDone()
          }}
        />
        {exam ? 'Đã thi xong' : 'Đã nộp xong'}
      </label>
    </article>
  )
}
