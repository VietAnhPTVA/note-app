import { describe, expect, it } from 'vitest'
import type { Course, Task } from '../types'
import { getLessonHours, getLessons, getNextLessons, getStudyTasks } from './courses'
import { EMPTY_EXAM, EMPTY_TASK, getOverdue, isPending } from './tasks'

// 25/12/2026 là Thứ sáu
const course: Course = {
  id: 'gt',
  name: 'Giải tích',
  code: '',
  teacher: '',
  color: 'blue',
  startDate: '2026-12-21',
  endDate: '2027-01-08',
  sessions: [
    { id: 'chieu', day: 5, start: '13:00', end: '15:30', room: 'B2' },
    { id: 'sang', day: 5, start: '07:00', end: '09:00', room: 'A1' },
  ],
  skipped: [{ sessionId: 'sang', date: '2027-01-01' }],
}

const task = (id: string, changes: Partial<Task>): Task => ({
  ...EMPTY_TASK,
  id,
  title: id,
  date: '2026-12-25',
  time: null,
  ...changes,
})

describe('lịch học', () => {
  it('xếp theo giờ, đúng thứ và chỉ trong thời gian của môn, tính cả ngày cuối', () => {
    const ids = (date: string) => getLessons([course], date).map((lesson) => lesson.session.id)
    expect(ids('2026-12-25')).toEqual(['sang', 'chieu'])
    expect(ids('2027-01-08')).toEqual(['sang', 'chieu'])
    expect(ids('2026-12-18')).toEqual([])
    expect(ids('2026-12-26')).toEqual([])
    expect(ids('2027-01-15')).toEqual([])
  })

  it('nghỉ một buổi không ảnh hưởng buổi khác', () => {
    const lessons = getNextLessons(course, new Date(2026, 11, 26), 3)
    expect(lessons.map(({ date, session, skipped }) => [date, session.id, skipped])).toEqual([
      ['2027-01-01', 'sang', true],
      ['2027-01-01', 'chieu', false],
      ['2027-01-08', 'sang', false],
    ])
  })

  it('buổi hôm nay đã tan thì không còn là buổi sắp tới', () => {
    const [next] = getNextLessons(course, new Date(2026, 11, 25, 9, 0), 1)
    expect([next.date, next.session.id]).toEqual(['2026-12-25', 'chieu'])
  })

  it('buổi tan đúng giờ chẵn thì không lấn sang giờ đó', () => {
    const [morning, afternoon] = getLessons([course], '2026-12-25')
    expect(getLessonHours(morning)).toEqual([7, 8])
    expect(getLessonHours(afternoon)).toEqual([13, 14, 15])
  })
})

describe('lịch thi và deadline', () => {
  const today = '2026-12-25'

  it('kỳ thi đã qua không tính là quá hạn, deadline thì có', () => {
    const exam = task('thi', { exam: EMPTY_EXAM, date: '2026-12-20' })
    const deadline = task('nop', { courseId: 'gt', date: '2026-12-20' })
    expect(getOverdue([exam, deadline], today)).toEqual([deadline])
    expect(isPending(exam, today)).toBe(false)
  })

  it('tách hai nhóm, deadline lặp lại chỉ hiện lần sắp tới', () => {
    const quiz = { courseId: 'gt', seriesId: 'quiz', virtual: true } as const
    const { exams, deadlines } = getStudyTasks(
      [
        task('quiz-3', { ...quiz, date: '2027-01-08' }),
        task('quiz-2', { ...quiz, date: '2027-01-01' }),
        task('quiz-1', { ...quiz, date: '2026-12-18' }),
        task('trễ', { courseId: 'gt', date: '2026-12-20' }),
        task('đã nộp', { courseId: 'gt', date: '2026-12-20', done: true }),
        task('việc thường', {}),
        task('thi', { exam: EMPTY_EXAM }),
      ],
      today,
    )
    expect(exams.map(({ id }) => id)).toEqual(['thi'])
    expect(deadlines.map(({ id }) => id)).toEqual(['trễ', 'quiz-2'])
  })
})
