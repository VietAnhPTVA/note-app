import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFERENCES, NO_LEAD } from '../../shared/reminders'
import type { ReminderSlot, Snooze, Task } from '../types'
import {
  buildReminder,
  describeLead,
  formatRemindAt,
  getDueSlots,
  getLeadName,
  getReminders,
  snoozeFor,
  snoozeUntil,
} from './reminders'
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

describe('getReminders', () => {
  const remind = (
    from: Date,
    to: Date,
    { slots = [] as ReminderSlot[], tasks = [] as Task[], preferences = {}, snoozes = [] as Snooze[] } = {},
  ) =>
    getReminders({
      slots,
      tasks,
      preferences: { ...DEFAULT_PREFERENCES, ...preferences },
      snoozes,
      from,
      to,
    })
  const meeting = { ...task('Họp nhóm', '2026-12-25'), time: '14:00' }
  const exam = {
    ...task('Giải tích', '2026-12-26'),
    time: '07:30',
    exam: { duration: 90, room: 'A2', seat: '12' },
  }

  it('lỡ nhiều khung giờ thì gộp một lời nhắc, tag theo khung muộn nhất', () => {
    const slots = [slot('20:00'), slot('08:00')]
    const tasks = [task('Nộp báo cáo', '2026-12-25')]
    expect(remind(at(7, 0), at(20, 0), { slots, tasks }).map((item) => item.tag)).toEqual([
      'reminder-2026-12-25-20:00',
    ])
    expect(remind(at(7, 0), at(7, 30), { slots, tasks })).toEqual([])
  })

  it('dọn dẹp công việc: đúng giờ đã chọn mới nhắc, còn việc cá nhân mới nhắc, tắt thì thôi', () => {
    const tasks = [task('Nộp báo cáo', '2026-12-25'), task('Trả sách', '2026-12-20')]
    expect(remind(at(20, 59), at(21, 0), { tasks })).toMatchObject([
      {
        kind: 'review',
        title: 'Dọn dẹp công việc: còn 2 việc',
        body: 'Trả sách, Nộp báo cáo',
        tag: 'review-2026-12-25-21:00',
      },
    ])
    expect(remind(at(21, 0), at(21, 1), { tasks })).toEqual([])
    const preferences = { reviewTime: '22:30' }
    expect(remind(at(20, 59), at(21, 0), { tasks, preferences })).toEqual([])
    expect(remind(at(22, 29), at(22, 30), { tasks, preferences })).toHaveLength(1)
    expect(remind(at(20, 0), at(23, 0), { tasks, preferences: { reviewTime: null } })).toEqual([])
    const shared = { ...tasks[0], organizationId: 'org' }
    expect(remind(at(20, 59), at(21, 0), { tasks: [shared] })).toEqual([])
  })

  it('dọn dẹp công việc trùng giờ nhắc tổng hợp thì chỉ còn một thông báo, vẫn có lịch thi', () => {
    const tasks = [task('Nộp báo cáo', '2026-12-25'), exam]
    const [first, ...rest] = remind(at(20, 59), at(21, 0), { slots: [slot('21:00')], tasks })
    expect(rest).toEqual([])
    expect(first).toMatchObject({ kind: 'review', title: 'Chưa xong 1 việc hôm nay' })
    expect(first.body).toContain('Ngày mai thi: Giải tích')
    // Không còn việc để dọn thì nhắc tổng hợp vẫn chạy như cũ.
    expect(remind(at(20, 59), at(21, 0), { slots: [slot('21:00')], tasks: [exam] })).toMatchObject([
      { kind: 'slot' },
    ])
  })

  it('báo trước giờ của việc theo số phút đã chọn, tắt hoặc đã xong thì không báo', () => {
    expect(remind(at(13, 49), at(13, 50), { tasks: [meeting] })).toMatchObject([
      { kind: 'task', title: 'Họp nhóm', body: 'Hôm nay lúc 14:00' },
    ])
    expect(remind(at(13, 48), at(13, 49), { tasks: [meeting] })).toEqual([])
    const early = { tasks: [meeting], preferences: { leadMinutes: 60 } }
    expect(remind(at(12, 59), at(13, 0), early)).toHaveLength(1)
    const off = { tasks: [meeting], preferences: { leadMinutes: null } }
    expect(remind(at(13, 0), at(14, 0), off)).toEqual([])
    expect(remind(at(13, 0), at(14, 0), { tasks: [{ ...meeting, done: true }] })).toEqual([])
  })

  it('mức nhắc riêng của việc thắng mức chung, kể cả khi mức chung đang tắt', () => {
    const early: Task = { ...meeting, leadMinutes: 60 }
    const preferences = { leadMinutes: null }
    expect(remind(at(12, 59), at(13, 0), { tasks: [early], preferences })).toHaveLength(1)
    expect(remind(at(13, 49), at(13, 50), { tasks: [early] })).toEqual([])
    const silent: Task = { ...meeting, leadMinutes: NO_LEAD }
    expect(remind(at(13, 0), at(14, 0), { tasks: [silent] })).toEqual([])
    const tomorrow: Task = { ...meeting, date: '2026-12-26', leadMinutes: 1440 }
    expect(remind(at(13, 59), at(14, 0), { tasks: [tomorrow] })).toMatchObject([
      { body: 'Ngày mai lúc 14:00' },
    ])
  })

  it('đổi mức nhắc sau khi đã báo thì báo lại, việc không có mức riêng giữ tag cũ', () => {
    const [first] = remind(at(13, 49), at(13, 50), { tasks: [meeting] })
    expect(first.tag).toBe(`task-${meeting.id}-2026-12-25-14:00`)
    const [again] = remind(at(13, 59), at(14, 0), { tasks: [{ ...meeting, leadMinutes: 0 }] })
    expect(again.tag).not.toBe(first.tag)
  })

  it('ghi đúng giờ sẽ báo, qua mốc rồi thì báo đúng giờ của việc', () => {
    const describeAt = (time: string, lead: number, repeats = false, now = at(8, 0)) =>
      describeLead('2026-12-25', time, lead, repeats, now)
    expect(describeAt('14:00', 60)).toBe('Báo lúc 13:00')
    expect(describeAt('08:30', 60)).toBe('Đã qua mốc này nên báo đúng giờ, lúc 08:30')
    expect(describeAt('08:30', 60, true)).toBe('Báo lúc 07:30')
    expect(describeAt('00:30', 60, true)).toBe('Báo lúc 23:30 hôm trước')
    expect(describeAt('14:00', 1440, true)).toBe('Báo lúc 14:00 hôm trước')
    expect(describeAt('14:00', 3 * 1440, true)).toBe('Báo lúc 14:00 của 3 ngày trước đó')
    expect(describeAt('14:00', 3 * 1440, false, new Date(2026, 11, 20))).toBe('Báo lúc 14:00 ngày 22/12/2026')
  })

  it('tên mức nhắc dùng đơn vị lớn nhất chia hết', () => {
    expect([0, 45, 90, 120, 2880, NO_LEAD].map(getLeadName)).toEqual([
      'Nhắc đúng giờ',
      'Nhắc trước 45 phút',
      'Nhắc trước 90 phút',
      'Nhắc trước 2 tiếng',
      'Nhắc trước 2 ngày',
      'Không nhắc',
    ])
  })

  it('việc thêm sát giờ thì báo đúng giờ, cùng tag với lần báo trước', () => {
    const [before] = remind(at(13, 49), at(13, 50), { tasks: [meeting] })
    const [onTime] = remind(at(13, 59), at(14, 0), { tasks: [meeting] })
    expect(onTime.tag).toBe(before.tag)
  })

  it('máy chủ tắt lâu thì không báo việc đã qua giờ hơn một tiếng', () => {
    expect(remind(at(10, 0), at(14, 59), { tasks: [meeting] })).toHaveLength(1)
    expect(remind(at(10, 0), at(15, 0), { tasks: [meeting] })).toEqual([])
  })

  it('hoãn thì nhắc lại đúng giờ đã hẹn, kể cả khi việc đã qua giờ hơn một tiếng', () => {
    const snooze = { id: meeting.id, date: meeting.date, time: '14:00', remindAt: at(16, 0) }
    const snoozes = [snooze]
    const [first] = remind(at(13, 49), at(13, 50), { tasks: [meeting] })
    // Đã hoãn thì không báo thêm lúc đúng giờ.
    expect(remind(at(13, 59), at(14, 0), { tasks: [meeting], snoozes })).toEqual([])
    const off = { leadMinutes: null }
    const again = remind(at(15, 59), at(16, 0), { tasks: [meeting], snoozes, preferences: off })
    expect(again).toMatchObject([{ title: 'Họp nhóm', taskId: meeting.id, date: meeting.date, time: '14:00' }])
    expect(again[0].tag).not.toBe(first.tag)
    expect(remind(at(16, 0), at(16, 1), { tasks: [meeting], snoozes })).toEqual([])

    for (const changes of [{ done: true }, { time: '17:30' }, { date: '2026-12-26' }]) {
      const tasks = [{ ...meeting, ...changes }]
      expect(remind(at(15, 59), at(16, 0), { tasks, snoozes })).toEqual([])
    }
  })

  it('giờ nhắc lại bỏ phần giây, chọn giờ đã qua thì sang ngày mai', () => {
    const now = at(14, 50, 40)
    expect(snoozeFor(now, 60)).toEqual(at(15, 50))
    expect(formatRemindAt(snoozeUntil(now, '20:00'), '2026-12-25')).toBe('lúc 20:00')
    expect(formatRemindAt(snoozeUntil(now, '07:00'), '2026-12-25')).toBe('lúc 07:00 ngày mai')
  })

  it('lịch thi không có bảng chọn hoãn', () => {
    const [reminder] = remind(new Date(2026, 11, 26, 7, 19), new Date(2026, 11, 26, 7, 20), {
      tasks: [exam],
    })
    expect(reminder.title).toBe('Thi: Giải tích')
    expect(reminder.taskId).toBeUndefined()
  })

  it('việc sau nửa đêm được báo từ tối hôm trước', () => {
    const tasks = [{ ...meeting, date: '2026-12-26', time: '00:05' }]
    expect(remind(at(23, 54), at(23, 55), { tasks })).toMatchObject([
      { body: 'Ngày mai lúc 00:05' },
    ])
  })

  it('08:00 báo gộp lịch thi và deadline của ngày mai, tắt được', () => {
    const deadline = { ...task('Nộp bài', '2026-12-26'), courseId: 'mon' }
    const tasks = [deadline, exam, task('Đi chợ', '2026-12-26')]
    expect(remind(at(7, 59), at(8, 0), { tasks })).toMatchObject([
      {
        title: 'Ngày mai có lịch thi và deadline',
        body: 'Giải tích lúc 07:30 phòng A2, Nộp bài',
      },
    ])
    expect(remind(at(8, 0), at(8, 1), { tasks })).toEqual([])
    expect(remind(at(7, 59), at(8, 0), { tasks, preferences: { dayBefore: false } })).toEqual([])
  })

  it('ghi rõ kỳ thi kèm phòng và số báo danh', () => {
    const tasks = [{ ...exam, date: '2026-12-25' }]
    expect(remind(at(7, 19), at(7, 20), { tasks })).toMatchObject([
      { title: 'Thi: Giải tích', body: 'Hôm nay lúc 07:30, Phòng A2, SBD 12' },
    ])
  })
})
