import { addMinutes, parseISO } from 'date-fns'
import type { CourseSession } from '../../shared/courses'
import type { Course, DateKey, Lesson, Task } from '../types'
import { fromKey, shiftDays, toKey, toTime } from './date'
import { createId } from './id'
import { isPending, sortTasks, toHour } from './tasks'

/** Môn vừa bị xóa thì không tìm thấy, coi như việc không thuộc môn nào. */
export const findCourse = (courses: Course[], id: string | null) =>
  courses.find((course) => course.id === id)

export const toCourseOptions = (courses: Course[]) =>
  courses.map(({ id, name, color }) => ({ value: id, label: name, dot: color }))

export const createSession = (day = 1): CourseSession => ({
  id: createId(),
  day,
  start: '',
  end: '',
  room: '',
})

/** Buổi học của các môn vào một ngày, theo giờ bắt đầu. Gồm cả buổi được nghỉ. */
export function getLessons(courses: Course[], date: DateKey): Lesson[] {
  const day = fromKey(date).getDay()
  return courses
    .filter((course) => course.startDate <= date && date <= course.endDate)
    .flatMap((course) =>
      course.sessions
        .filter((session) => session.day === day)
        .map((session) => ({
          id: `${course.id}@${session.id}@${date}`,
          course,
          session,
          date,
          skipped: course.skipped.some(
            (item) => item.sessionId === session.id && item.date === date,
          ),
        })),
    )
    .toSorted((a, b) => a.session.start.localeCompare(b.session.start))
}

/** `count` buổi học tới của một môn, không gồm buổi hôm nay đã tan. */
export function getNextLessons(course: Course, now: Date, count: number) {
  const today = toKey(now)
  const lessons: Lesson[] = []
  if (course.sessions.length === 0) return lessons
  let date = course.startDate > today ? course.startDate : today
  for (; date <= course.endDate && lessons.length < count; date = shiftDays(date, 1)) {
    lessons.push(
      ...getLessons([course], date).filter(
        ({ session }) => date > today || session.end > toTime(now),
      ),
    )
  }
  return lessons.slice(0, count)
}

export const formatHours = ({ start, end }: CourseSession) => `${start} đến ${end}`

/** Các giờ có buổi học đang diễn ra: 07:00 đến 09:30 là 7, 8, 9. */
export function getLessonHours({ session }: Lesson) {
  const first = toHour(session.start)
  const last = session.end.endsWith(':00') ? toHour(session.end) - 1 : toHour(session.end)
  return Array.from({ length: last - first + 1 }, (_, index) => first + index)
}

/** Kỳ thi hôm nay đã hết giờ làm bài. Không ghi số phút thì tính từ giờ bắt đầu. */
const isExamOver = ({ date, time, exam }: Task, now: Date) =>
  Boolean(exam && time) && addMinutes(parseISO(`${date}T${time}`), exam?.duration ?? 0) <= now

/**
 * Lịch thi và deadline cho trang Học tập, chung một danh sách theo ngày. Việc đã xong ở lại tới hết
 * hạn để còn bỏ tick được. Deadline lặp lại chỉ hiện lần sắp tới.
 */
export function getStudyTasks(tasks: Task[], now: Date) {
  const today = toKey(now)
  const seen = new Set<string | null>()
  const study = sortTasks(tasks)
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .filter((task) => {
      if (!task.exam && !task.courseId) return false
      if (task.done ? task.date < today : !isPending(task, today) || isExamOver(task, now)) return false
      if (!task.virtual) return true
      if (task.date < today) return false
      if (seen.has(task.seriesId)) return false
      seen.add(task.seriesId)
      return true
    })
  return {
    pending: study.filter((task) => !task.done),
    done: study.filter((task) => task.done),
  }
}
