import { describe, expect, it } from 'vitest'
import type { Task } from '../types'
import { DEFAULT_LABELS } from './labels'
import { countByLabel, getPeriods, getStreak, percent } from './stats'
import { EMPTY_TASK } from './tasks'

// 25/12/2026 là Thứ sáu, tuần bắt đầu 21/12.
const today = '2026-12-25'
let id = 0
const task = (date: string, done: boolean, changes: Partial<Task> = {}): Task => ({
  ...EMPTY_TASK,
  id: String(++id),
  title: 'Việc',
  date,
  time: null,
  done,
  ...changes,
})

describe('getPeriods', () => {
  const tasks = [
    task('2026-12-20', true),
    task('2026-12-21', true),
    task('2026-12-25', false),
    task('2026-12-26', false),
    task('2026-11-30', true),
  ]

  it('tuần tính từ thứ hai, kỳ hiện tại không tính việc của ngày mai', () => {
    const periods = getPeriods(tasks, today, 'week', 2)
    expect(periods.map(({ label, done, total }) => [label, done, total])).toEqual([
      ['14/12 – 20/12', 1, 1],
      ['21/12 – 27/12', 1, 2],
    ])
    expect(periods.map(percent)).toEqual([100, 50])
  })

  it('theo tháng, tháng không có việc thì không có tỷ lệ', () => {
    const periods = getPeriods(tasks, today, 'month', 3)
    expect(periods.map(({ label }) => label)).toEqual(['Tháng 10', 'Tháng 11', 'Tháng 12'])
    expect(periods.map(percent)).toEqual([null, 100, 67])
  })

  it('đếm theo nhãn trong kỳ, bỏ nhãn không có việc', () => {
    const [period] = getPeriods(tasks, today, 'week', 1)
    const labelled = [...tasks, task('2026-12-22', true, { label: 'work' })]
    expect(countByLabel(labelled, period, DEFAULT_LABELS)).toEqual([
      { label: DEFAULT_LABELS[1], done: 1, total: 1 },
      { label: undefined, done: 1, total: 2 },
    ])
  })
})

describe('getStreak', () => {
  it('ngày trống không làm đứt, ngày còn việc thì đứt, hôm nay còn việc chưa đứt', () => {
    const days = [
      task('2026-12-15', true),
      task('2026-12-16', true),
      task('2026-12-17', true),
      task('2026-12-18', false),
      task('2026-12-20', true),
      task('2026-12-23', true),
    ]
    expect(getStreak(days, today)).toEqual({ current: 2, best: 3 })
    expect(getStreak([...days, task(today, false)], today)).toEqual({ current: 2, best: 3 })
    expect(getStreak([...days, task(today, true)], today)).toEqual({ current: 3, best: 3 })
  })
})
