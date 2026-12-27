import { api } from '../lib/api'
import type { Course, Lesson } from '../types'
import { useSyncedList } from './useSyncedList'

export const COURSES_PATH = '/courses'

/** Môn học của mình. Thêm, sửa, xóa môn nằm ở hộp thoại, để lưu lỗi vẫn còn chữ đã gõ. */
export function useCourses(onSaveError: (error?: Error) => void) {
  const { items: courses, query, save } = useSyncedList<Course>(COURSES_PATH, onSaveError)

  const actions = {
    setSkipped: ({ course, session, date }: Lesson, isSkipped: boolean) => {
      const others = course.skipped.filter(
        (item) => item.sessionId !== session.id || item.date !== date,
      )
      const skipped = isSkipped ? [...others, { sessionId: session.id, date }] : others
      save({
        apply: (items) =>
          items.map((item) => (item.id === course.id ? { ...item, skipped } : item)),
        send: () => api('PATCH', `${COURSES_PATH}/${course.id}`, { skipped }),
      })
    },
  }

  return { courses, query, actions }
}

export type CourseActions = ReturnType<typeof useCourses>['actions']
