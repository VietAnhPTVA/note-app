import { describe, expect, it } from 'vitest'
import { toStoredRepeat } from '../../shared/tasks'
import type { Task } from '../types'
import { alignToRepeat, expandTasks, getRepeatDates, splitSeries, toRow } from './repeat'
import { EMPTY_TASK, getOverdue, isMissed, searchTasks } from './tasks'

const task = (id: string, date: string, changes: Partial<Task> = {}): Task => ({
  ...EMPTY_TASK,
  id,
  title: id,
  date,
  time: null,
  ...changes,
})
const range = { from: '2026-12-21', to: '2026-12-27' }
const datesOf = (tasks: Task[]) => tasks.map((item) => item.date).toSorted()

describe('getRepeatDates', () => {
  it('chỉ trả về ngày trong khoảng, không trước ngày bắt đầu và không sau ngày dừng', () => {
    const daily = task('a', '2026-12-24', { repeat: 'daily' })
    expect(getRepeatDates(daily, range)).toEqual([
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ])
    expect(getRepeatDates({ ...daily, repeatUntil: '2026-12-24' }, range)).toEqual(['2026-12-24'])
    const weekly = task('b', '2026-11-04', { repeat: 'weekly' })
    expect(getRepeatDates(weekly, range)).toEqual(['2026-12-23'])
  })

  it('việc ngày 31 rơi về cuối tháng ngắn rồi trở lại ngày 31', () => {
    const monthly = task('a', '2027-01-31', { repeat: 'monthly' })
    expect(getRepeatDates(monthly, { from: '2027-02-01', to: '2027-04-01' })).toEqual([
      '2027-02-28',
      '2027-03-31',
    ])
  })
})

describe('lặp nhiều thứ trong tuần', () => {
  it('chỉ rơi vào các thứ đã chọn, dừng đúng ngày', () => {
    const gym = task('g', '2026-12-23', { repeat: 'weekly:1,3,5' })
    const twoWeeks = { from: '2026-12-21', to: '2027-01-01' }
    expect(getRepeatDates(gym, twoWeeks)).toEqual([
      '2026-12-23',
      '2026-12-25',
      '2026-12-28',
      '2026-12-30',
      '2027-01-01',
    ])
    expect(getRepeatDates({ ...gym, repeatUntil: '2026-12-25' }, twoWeeks)).toHaveLength(2)
  })

  it('ngày bắt đầu dời tới đúng thứ gần nhất', () => {
    expect(alignToRepeat('2026-12-26', 'weekly:1,3,5')).toBe('2026-12-28')
    expect(alignToRepeat('2026-12-28', 'weekly:1,3,5')).toBe('2026-12-28')
    expect(alignToRepeat('2026-12-26', 'weekly')).toBe('2026-12-26')
  })
})

describe('toStoredRepeat', () => {
  it('xếp từ thứ hai, một thứ là hằng tuần, đủ bảy thứ là hằng ngày', () => {
    expect(toStoredRepeat('weekly:5,0,1')).toBe('weekly:1,5,0')
    expect(toStoredRepeat('weekly:4')).toBe('weekly')
    expect(toStoredRepeat('weekly:0,1,2,3,4,5,6')).toBe('daily')
    expect(toStoredRepeat('monthly')).toBe('monthly')
  })
})

describe('expandTasks', () => {
  const series = task('s', '2026-12-24', { repeat: 'daily' })
  const [first] = expandTasks([series], [range])

  it('lần đã tick, dời hoặc xóa riêng thay cho lần tính ra, không bị lặp đôi', () => {
    const [, second, third] = expandTasks([series], [range])
    const rows = [
      series,
      { ...toRow(first), done: true },
      { ...toRow(second), date: '2026-12-30' },
      { ...toRow(third), cancelled: true },
    ]
    expect(datesOf(expandTasks(rows, [range]))).toEqual(['2026-12-24', '2026-12-27', '2026-12-30'])
  })

  it('các khoảng chồng nhau không sinh trùng', () => {
    expect(expandTasks([series], [range, range])).toHaveLength(4)
  })

  it('cắt chuỗi thì giữ lần đã xong, bỏ những lần sau', () => {
    const rows = [series, { ...toRow(first), done: true }]
    expect(datesOf(expandTasks(splitSeries(rows, 's', '2026-12-26', null), [range]))).toEqual([
      '2026-12-24',
      '2026-12-25',
    ])
    expect(datesOf(expandTasks(splitSeries(rows, 's', '2026-12-24', null), [range]))).toEqual([
      '2026-12-24',
    ])
  })
})

describe('getOverdue', () => {
  const overdue = (series: Task, today = '2026-12-25') =>
    datesOf(getOverdue(expandTasks([series], [{ from: '2026-11-01', to: '2027-01-31' }]), today))

  it('việc lặp lại chỉ quá hạn ở lần gần nhất, khi hôm nay không có lần mới', () => {
    expect(overdue(task('a', '2026-12-01', { repeat: 'daily' }))).toEqual([])
    expect(overdue(task('b', '2026-12-02', { repeat: 'weekly' }))).toEqual(['2026-12-23'])
    const stopped = { repeat: 'weekly', repeatUntil: '2026-12-24' } as const
    expect(overdue(task('c', '2026-12-02', stopped))).toEqual([])
  })

  it('các lần cũ hơn là bỏ lỡ, lần gần nhất và hôm nay thì không', () => {
    const missed = (series: Task) =>
      datesOf(expandTasks([series], [{ from: '2026-12-01', to: '2026-12-31' }]).filter((item) => isMissed(item, '2026-12-25')))
    expect(missed(task('a', '2026-12-22', { repeat: 'daily' }))).toEqual([
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
    ])
    expect(missed(task('b', '2026-12-16', { repeat: 'weekly' }))).toEqual(['2026-12-16'])
    expect(missed(task('c', '2026-12-20'))).toEqual([])
  })

  it('đã bỏ lần gần nhất thì lần trước đó không quay lại thành quá hạn', () => {
    const series = task('a', '2026-12-01', { repeat: 'daily' })
    const today = expandTasks([series], [range]).find((item) => item.date === '2026-12-25')!
    const rows = [series, { ...toRow(today), cancelled: true }]
    expect(getOverdue(expandTasks(rows, [range]), '2026-12-25')).toEqual([])
  })
})

describe('searchTasks', () => {
  const filter = { text: '', label: '', priority: '', status: '' } as const

  it('tìm không dấu trong tên, mô tả, checklist; chuỗi lặp chỉ ra lần sắp tới', () => {
    const tasks = expandTasks(
      [
        task('Nộp báo cáo', '2026-12-20'),
        task('Họp', '2026-12-26', { note: 'Mang báo cáo' }),
        task('Đọc sách', '2026-12-20', { repeat: 'daily' }),
      ],
      [range],
    )
    const search = (text: string) =>
      searchTasks(tasks, { ...filter, text }, '2026-12-25').map((item) => [item.title, item.date])
    expect(search('bao cao')).toEqual([
      ['Họp', '2026-12-26'],
      ['Nộp báo cáo', '2026-12-20'],
    ])
    expect(search('doc sach')).toEqual([['Đọc sách', '2026-12-25']])
  })

  it('lọc theo nhãn, ưu tiên và trạng thái', () => {
    const tasks = [
      task('a', '2026-12-25', { label: 'study', priority: 'high' }),
      task('b', '2026-12-25', { label: 'study', done: true }),
    ]
    const ids = (changes: object) =>
      searchTasks(tasks, { ...filter, ...changes }, '2026-12-25').map((item) => item.id)
    expect(ids({ label: 'study' })).toEqual(['a', 'b'])
    expect(ids({ priority: 'high' })).toEqual(['a'])
    expect(ids({ status: 'done' })).toEqual(['b'])
  })
})
