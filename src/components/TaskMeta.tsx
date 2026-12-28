import { differenceInCalendarDays } from 'date-fns'
import { Bell, BellOff, Flag, GraduationCap, Repeat } from 'lucide-react'
import { NO_LEAD } from '../../shared/reminders'
import { useWorkspace } from '../hooks/useWorkspace'
import { findCourse } from '../lib/courses'
import { fromKey } from '../lib/date'
import { findLabel } from '../lib/labels'
import { findSnooze, formatRemindAt, getLeadName } from '../lib/reminders'
import { getRepeatName, isMissed, PRIORITY_NAMES } from '../lib/tasks'
import type { DateKey, Task } from '../types'
import { LabelDot } from './LabelDot'

interface Props {
  task: Task
  today: DateKey
  /** Ghi thêm việc có checklist, mô tả, cho nơi không mở được tại chỗ. */
  showDetails?: boolean
}

/** Dòng chữ nhỏ dưới tên việc: nhãn, ưu tiên, quá hạn, lặp lại. Không có gì thì không hiện. */
export function TaskMeta({ task, today, showDetails }: Props) {
  const { organization, organizations, labels, courses, snoozes } = useWorkspace()
  const label = findLabel(labels, task.label)
  const course = findCourse(courses, task.courseId)
  // Trong tổ chức thì cần biết việc của ai, ở không gian cá nhân thì cần biết việc từ đâu.
  const owner = organizations.find((item) => item.id === task.organizationId)
  const context = organization
    ? owner?.members.find((member) => member.id === task.assigneeId)?.name
    : owner?.name
  const lateDays = task.done || task.exam ? 0 : differenceInCalendarDays(fromKey(today), fromKey(task.date))
  const missed = isMissed(task, today)
  const snooze = findSnooze(snoozes, task)
  const showsLead = Boolean(task.time && !task.done && !snooze) && (task.leadMinutes ?? null) !== null
  const hasSteps = showDetails && task.steps.length > 0
  const hasNote = showDetails && Boolean(task.note)
  const hasMeta =
    snooze ||
    showsLead ||
    context ||
    lateDays > 0 ||
    label ||
    course ||
    task.exam ||
    task.repeat ||
    task.priority !== 'normal' ||
    hasSteps ||
    hasNote
  if (!hasMeta) return null

  return (
    <span className="task-meta">
      {snooze && (
        <span className="task-snooze">
          <Bell />
          Nhắc lại {formatRemindAt(snooze.remindAt, today)}
        </span>
      )}
      {showsLead && (
        <span>
          {task.leadMinutes === NO_LEAD ? <BellOff /> : <Bell />}
          {getLeadName(task.leadMinutes)}
        </span>
      )}
      {lateDays > 0 &&
        (missed ? <span>Bỏ lỡ</span> : <span className="task-late">Quá hạn {lateDays} ngày</span>)}
      {task.exam && (
        <>
          <span className="task-exam">
            <GraduationCap />
            Lịch thi
          </span>
          {task.exam.room && <span>Phòng {task.exam.room}</span>}
          {task.exam.seat && <span>SBD {task.exam.seat}</span>}
          {task.exam.duration && <span>{task.exam.duration} phút</span>}
        </>
      )}
      {course && (
        <span>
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
      {label && (
        <span>
          <LabelDot color={label.color} />
          {label.name}
        </span>
      )}
      {task.repeat && (
        <span>
          <Repeat />
          {getRepeatName(task.repeat)}
        </span>
      )}
      {context && <span>{context}</span>}
      {hasSteps && (
        <span>
          Checklist {task.steps.filter((step) => step.done).length}/{task.steps.length}
        </span>
      )}
      {hasNote && <span>Có mô tả</span>}
    </span>
  )
}
