import { describe, expect, it } from 'vitest'
import type { ReminderSlot, Task } from '../types'
import { buildReminder, getDueSlots, getReminder } from './reminders'
import { EMPTY_TASK } from './tasks'

const slot = (time: string, extra: Partial<ReminderSlot> = {}): ReminderSlot => ({
  id: time,
  time,
  days: [0, 1, 2, 3, 4, 5, 6],
  enabled: true,
  ...extra,
})
const task = (title: string, date: string, done = false): Task => ({
  ...EMPTY_TASK,
  id: title,
  title,
  date,
  time: null,
  done,
})
// 25/12/2026 là Thứ sáu
const at = (hour: number, minute: number, second = 0) =>
  new Date(2026, 11, 25, hour, minute, second)

describe('getDueSlots', () => {
  it('trả về khung giờ vừa đi qua và không lặp lại ở lần kiểm tra sau', () => {
    const slots = [slot('08:00'), slot('20:00')]
    expect(getDueSlots(slots, at(7, 59, 50), at(8, 0, 5)).map((s) => s.time)).toEqual(['08:00'])
    expect(getDueSlots(slots, at(8, 0, 5), at(8, 0, 20))).toEqual([])
  })

  it('bỏ qua khung giờ đã tắt hoặc không áp dụng cho hôm nay', () => {
    const slots = [slot('08:00', { enabled: false }), slot('08:00', { days: [0, 6] })]
    expect(getDueSlots(slots, at(7, 0), at(9, 0))).toEqual([])
  })

  it('sau khi qua ngày chỉ tính các khung của hôm nay, gồm cả 00:00', () => {
    const yesterday = new Date(2026, 11, 24, 12, 0)
    const slots = [slot('00:00'), slot('07:00'), slot('20:00')]
    expect(getDueSlots(slots, yesterday, at(8, 0)).map((s) => s.time)).toEqual(['00:00', '07:00'])
  })
})

describe('buildReminder', () => {
  it('gộp việc hôm nay và việc quá hạn, bỏ việc đã xong và việc ngày sau', () => {
    const tasks = [
      task('Nộp báo cáo', '2026-12-25'),
      task('Đã xong', '2026-12-25', true),
      task('Trả sách', '2026-12-20'),
      task('Đi chợ', '2026-12-26'),
    ]
    expect(buildReminder(tasks, '2026-12-25')).toEqual({
      title: 'Chưa xong 1 việc hôm nay và 1 việc quá hạn',
      body: 'Nộp báo cáo, Trả sách',
    })
  })

  it('nhắc kỳ thi ngày mai, kể cả khi hôm nay đã xong hết việc', () => {
    const exam = {
      ...task('Thi Giải tích', '2026-12-26'),
      time: '07:30',
      exam: { duration: 90, room: 'A101', seat: '' },
    }
    expect(buildReminder([exam], '2026-12-25')).toEqual({
      title: 'Ngày mai bạn có lịch thi',
      body: 'Thi Giải tích lúc 07:30 phòng A101',
    })
    expect(buildReminder([task('Nộp báo cáo', '2026-12-25'), exam], '2026-12-25')?.body).toBe(
      'Nộp báo cáo. Ngày mai thi: Thi Giải tích lúc 07:30 phòng A101',
    )
    expect(buildReminder([exam], '2026-12-24')).toBeNull()
  })

  it('không nhắc khi đã xong hết', () => {
    expect(buildReminder([task('Đã xong', '2026-12-25', true)], '2026-12-25')).toBeNull()
  })
})

describe('getReminder', () => {
  const tasks = [task('Nộp báo cáo', '2026-12-25')]

  it('lỡ nhiều khung giờ thì gộp một lời nhắc, tag theo khung muộn nhất', () => {
    const slots = [slot('20:00'), slot('08:00')]
    expect(getReminder(slots, tasks, at(7, 0), at(20, 0))?.tag).toBe('reminder-2026-12-25-20:00')
  })

  it('chưa đến giờ thì không có gì', () => {
    expect(getReminder([slot('20:00')], tasks, at(7, 0), at(8, 0))).toBeNull()
  })
})
