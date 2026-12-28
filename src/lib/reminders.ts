import { addDays, differenceInCalendarDays, parse, startOfDay } from 'date-fns'
import {
  DAY_BEFORE_TIME,
  LEAD_MINUTES,
  NO_LEAD,
  type ReminderPreferences,
} from '../../shared/reminders.ts'
import type { DateKey, ReminderSlot, Snooze, Task, TimeKey } from '../types.ts'
import { formatRelative, formatShort, shiftDays, toKey, toTime } from './date.ts'
import { getOverdue, getReviewTasks, sortTasks } from './tasks.ts'

const MINUTE_MS = 60_000

/** Lựa chọn "Tự chọn thời gian" trong danh sách mức nhắc. */
export const CUSTOM_LEAD = 'custom'
export const CUSTOM_LEAD_OPTION = { value: CUSTOM_LEAD, label: 'Tự chọn thời gian' }
/** Số phút điền sẵn khi mở ô tự chọn mà đang nhắc đúng giờ hoặc không nhắc. */
export const DEFAULT_CUSTOM_LEAD = 15
export const isCustomLead = (lead: number | null) =>
  lead !== null && lead !== NO_LEAD && !LEAD_MINUTES.includes(lead)

const UNIT_NAMES = { 1: 'phút', 60: 'tiếng', 1440: 'ngày' }

/** 120 phút là 2 tiếng, 90 phút vẫn là 90 phút. */
export function splitLead(minutes: number) {
  const unit = minutes % 1440 === 0 ? 1440 : minutes % 60 === 0 ? 60 : 1
  return { amount: minutes / unit, unit } as const
}

/** "đúng giờ", "trước 45 phút" */
export function formatLead(minutes: number) {
  if (minutes === 0) return 'đúng giờ'
  const { amount, unit } = splitLead(minutes)
  return `trước ${amount} ${UNIT_NAMES[unit]}`
}

/** "Nhắc trước 1 tiếng" */
export const getLeadName = (lead: number | null) =>
  lead === null || lead === NO_LEAD ? 'Không nhắc' : `Nhắc ${formatLead(lead)}`

/** Báo việc này trước bao nhiêu phút: theo mức riêng, không có thì theo mức chung. null là không báo. */
export function getLead(task: Task, common: ReminderPreferences['leadMinutes']) {
  const lead = task.leadMinutes ?? common
  return lead === NO_LEAD ? null : lead
}

/** "Báo lúc 08:00". Việc lặp lại thì không ghi ngày, vì mỗi lần một ngày khác nhau. */
export function describeLead(
  date: DateKey,
  time: TimeKey,
  lead: number,
  repeats: boolean,
  now = new Date(),
) {
  const startsAt = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date())
  const at = new Date(startsAt.getTime() - lead * MINUTE_MS)
  if (lead > 0 && !repeats && at <= now && startsAt > now) {
    return `Đã qua mốc này nên báo đúng giờ, lúc ${time}`
  }
  const days = differenceInCalendarDays(startsAt, at)
  if (days <= 1) return `Báo lúc ${toTime(at)}${days === 1 ? ' hôm trước' : ''}`
  return `Báo lúc ${toTime(at)} ${repeats ? `của ${days} ngày trước đó` : `ngày ${formatShort(toKey(at))}`}`
}

/** Các khung giờ của ngày `to` rơi vào khoảng (from, to]. */
export function getDueSlots(slots: ReminderSlot[], from: Date, to: Date) {
  const dayStart = startOfDay(to)
  // Lần kiểm tra trước ở hôm qua thì tính từ đầu hôm nay, gồm cả khung 00:00.
  const after = from < dayStart ? dayStart.getTime() - 1 : from.getTime()

  return slots.filter((slot) => {
    if (!slot.enabled || !slot.days.includes(to.getDay())) return false
    const at = parse(slot.time, 'HH:mm', to).getTime()
    return at > after && at <= to.getTime()
  })
}

/** Giờ dọn dẹp của ngày `to` rơi vào khoảng (from, to]. */
export function isReviewDue({ reviewTime }: ReminderPreferences, from: Date, to: Date) {
  if (!reviewTime) return false
  const at = parse(reviewTime, 'HH:mm', to)
  return at > from && at <= to
}

/** Lời nhắc hẹn lại rơi vào khoảng (from, to]. */
export function isSnoozeDue({ remindAt }: Snooze, from: Date, to: Date) {
  const at = new Date(remindAt)
  return at > from && at <= to
}

/** Lời nhắc hẹn lại của việc. Việc đã xong, đã đổi ngày giờ thì không còn. */
export const findSnooze = (snoozes: Snooze[], task: Task) =>
  snoozes.find(
    ({ id, date, time }) =>
      !task.done && id === task.id && date === task.date && time === task.time,
  )

/** Sau `minutes` phút, bỏ phần giây để nhắc đúng giờ đã ghi trên nút. */
export const snoozeFor = (now: Date, minutes: number) =>
  new Date(Math.floor(now.getTime() / MINUTE_MS + minutes) * MINUTE_MS)

/** Lần tới đồng hồ chỉ `time`: hôm nay, hoặc ngày mai khi giờ đó đã qua. */
export function snoozeUntil(now: Date, time: TimeKey) {
  const at = parse(time, 'HH:mm', now)
  return at > now ? at : addDays(at, 1)
}

/** "lúc 15:50", sang ngày khác thì "lúc 07:00 ngày mai". */
export function formatRemindAt(remindAt: Snooze['remindAt'], today: DateKey) {
  const at = new Date(remindAt)
  const date = toKey(at)
  const day = date === today ? '' : ` ${formatRelative(date, today).toLowerCase()}`
  return `lúc ${toTime(at)}${day}`
}

/** Lịch thi, hoặc deadline của một môn. */
const isStudyTask = (task: Task) => Boolean(task.exam || task.courseId)

/** "Giải tích lúc 07:30 phòng A2" */
const describeTask = ({ title, time, exam }: Task) =>
  [title, time && `lúc ${time}`, exam?.room && `phòng ${exam.room}`].filter(Boolean).join(' ')

/** Kỳ thi ngày mai, nhắc trước một hôm để còn chuẩn bị. */
function describeExams(tasks: Task[], today: DateKey) {
  const exams = tasks.filter(
    (task) => task.exam && !task.done && task.date === shiftDays(today, 1),
  )
  return exams.map(describeTask).join(', ')
}

/** "Nộp báo cáo, Trả sách, Đi chợ và 2 việc khác" */
function listTitles(tasks: Task[]) {
  const titles = tasks.slice(0, 3).map((task) => task.title)
  const rest = tasks.length - titles.length
  return titles.join(', ') + (rest > 0 ? ` và ${rest} việc khác` : '')
}

/** Nội dung nhắc việc, hoặc null nếu không còn việc nào chưa xong và ngày mai không thi. */
export function buildReminder(tasks: Task[], today: DateKey) {
  const exams = describeExams(tasks, today)
  const open = tasks.filter((task) => !task.done && task.date === today)
  const overdue = getOverdue(tasks, today)
  if (open.length + overdue.length === 0) {
    return exams ? { title: 'Ngày mai bạn có lịch thi', body: exams } : null
  }

  const counts = [
    open.length > 0 && `${open.length} việc hôm nay`,
    overdue.length > 0 && `${overdue.length} việc quá hạn`,
  ].filter(Boolean)
  const all = [...open, ...overdue]

  return {
    title: `Chưa xong ${counts.join(' và ')}`,
    body: listTitles(all) + (exams && `. Ngày mai thi: ${exams}`),
  }
}

export interface Reminder {
  /** `slot` là nhắc tổng hợp theo khung giờ, `review` là mời dọn dẹp công việc cuối ngày, `task` là báo giờ một việc, `eve` là lịch thi và deadline ngày mai, `pomodoro` là hết giờ một chặng. */
  kind: 'slot' | 'review' | 'task' | 'eve' | 'pomodoro' | 'test'
  title: string
  body: string
  /** Mỗi lời nhắc một tag: trình duyệt gộp thông báo trùng tag, nên app và máy chủ cùng nhắc vẫn chỉ hiện một. */
  tag: string
  /** Sau lúc này (tính bằng ms) thì lời nhắc đã cũ, không gửi nữa. */
  expiresAt: number
  /** Việc mà người dùng chọn được Đã xong, hoãn hay để mai. Lịch thi thì không. */
  taskId?: string
  /** Ngày giờ của việc đó, để hoãn ngay từ nút trên thông báo. */
  date?: DateKey
  time?: TimeKey | null
}

const HOUR_MS = 60 * MINUTE_MS
/** Việc đã tới giờ quá lâu thì thôi báo, khung giờ sẽ nhắc nó như việc quá hạn. */
const TASK_EXPIRY_MS = HOUR_MS
const SLOT_EXPIRY_MS = 4 * HOUR_MS

/**
 * Nhắc tổng hợp và mời dọn dẹp công việc. Cùng giờ thì gộp làm một: nội dung của nhắc tổng hợp, vì có cả việc
 * nhóm và lịch thi, còn bấm vào thì mở màn Dọn dẹp công việc.
 */
function getSummaryReminders({ slots, tasks, preferences, from, to }: ReminderInput): Reminder[] {
  const today = toKey(to)
  const { reviewTime } = preferences
  const reviewTasks = isReviewDue(preferences, from, to) ? getReviewTasks(tasks, today) : []
  const lastTime = getDueSlots(slots, from, to)
    .map((slot) => slot.time)
    .toSorted()
    .at(-1)
  const summary = lastTime ? buildReminder(tasks, today) : null
  const expiresAt = to.getTime() + SLOT_EXPIRY_MS
  const isMerged = reviewTasks.length > 0 && lastTime === reviewTime

  const reminders: Reminder[] = []
  if (summary && !isMerged) {
    reminders.push({ ...summary, kind: 'slot', tag: `reminder-${today}-${lastTime}`, expiresAt })
  }
  if (reviewTasks.length > 0) {
    const content = (isMerged && summary) || {
      title: `Dọn dẹp công việc: còn ${reviewTasks.length} việc`,
      body: listTitles(reviewTasks),
    }
    reminders.push({ ...content, kind: 'review', tag: `review-${today}-${reviewTime}`, expiresAt })
  }
  return reminders
}

/** Lịch thi và deadline của ngày mai, báo một lần vào sáng hôm trước. */
function getEveReminder(tasks: Task[], from: Date, to: Date): Reminder[] {
  const today = toKey(to)
  const dueAt = parse(DAY_BEFORE_TIME, 'HH:mm', to)
  if (from >= dueAt || to < dueAt) return []

  const tomorrow = sortTasks(
    tasks.filter((task) => !task.done && task.date === shiftDays(today, 1) && isStudyTask(task)),
  )
  if (tomorrow.length === 0) return []
  const kinds = [
    tomorrow.some((task) => task.exam) && 'lịch thi',
    tomorrow.some((task) => !task.exam) && 'deadline',
  ].filter(Boolean)
  return [
    {
      kind: 'eve',
      title: `Ngày mai có ${kinds.join(' và ')}`,
      body: tomorrow.map(describeTask).join(', '),
      tag: `eve-${today}`,
      expiresAt: addDays(startOfDay(to), 1).getTime(),
    },
  ]
}

/** Nội dung báo giờ một việc. */
function describeReminder(task: Task, today: DateKey) {
  // Ghi giờ thật chứ không ghi "còn 10 phút", vì thông báo có thể tới máy trễ.
  const when = `${formatRelative(task.date, today)} lúc ${task.time}`
  const { exam } = task
  const details = [exam?.room && `Phòng ${exam.room}`, exam?.seat && `SBD ${exam.seat}`]
  const prefix = exam ? 'Thi: ' : task.courseId ? 'Deadline: ' : ''
  return {
    kind: 'task' as const,
    title: prefix + task.title,
    body: [when, ...details].filter(Boolean).join(', '),
    // Có mức riêng trong tag để đổi mức sau khi đã báo thì vẫn báo lại.
    tag: ['task', task.id, task.date, task.time, task.leadMinutes].filter((part) => part != null).join('-'),
    ...(!exam && { taskId: task.id, date: task.date, time: task.time }),
  }
}

/**
 * Báo giờ từng việc. Mỗi việc có hai mốc: trước giờ và đúng giờ. Mốc sau chỉ để dự phòng, ví dụ
 * việc vừa thêm khi đã qua mốc trước. Hai mốc chung tag nên đã báo một lần thì thôi.
 */
function getTaskReminders(
  tasks: Task[],
  snoozes: Snooze[],
  common: ReminderPreferences['leadMinutes'],
  from: Date,
  to: Date,
): Reminder[] {
  return tasks.flatMap((task) => {
    if (task.done || !task.time || findSnooze(snoozes, task)) return []
    const leadMinutes = getLead(task, common)
    if (leadMinutes === null) return []
    const startsAt = parse(`${task.date} ${task.time}`, 'yyyy-MM-dd HH:mm', to).getTime()
    const isDue = [startsAt - leadMinutes * MINUTE_MS, startsAt].some(
      (at) => at > from.getTime() && at <= to.getTime(),
    )
    const expiresAt = startsAt + TASK_EXPIRY_MS
    if (!isDue || to.getTime() >= expiresAt) return []

    return { ...describeReminder(task, toKey(to)), expiresAt }
  })
}

/** Lời nhắc hẹn lại vẫn báo khi đã qua giờ của việc, và cả khi tắt báo giờ từng việc. */
function getSnoozedReminders(tasks: Task[], snoozes: Snooze[], from: Date, to: Date): Reminder[] {
  return tasks.flatMap((task) => {
    const snooze = findSnooze(snoozes, task)
    if (!snooze || !isSnoozeDue(snooze, from, to)) return []
    const remindAt = new Date(snooze.remindAt).getTime()
    const expiresAt = remindAt + TASK_EXPIRY_MS
    if (to.getTime() >= expiresAt) return []
    const reminder = describeReminder(task, toKey(to))
    // Mỗi lần hoãn một tag, không thì bị coi là đã báo rồi.
    return { ...reminder, tag: `${reminder.tag}-${remindAt}`, expiresAt }
  })
}

interface ReminderInput {
  slots: ReminderSlot[]
  tasks: Task[]
  preferences: ReminderPreferences
  snoozes: Snooze[]
  from: Date
  to: Date
}

/** Mọi lời nhắc đến hạn trong khoảng (from, to]. Nơi gọi tự bỏ những tag đã báo. */
export function getReminders(input: ReminderInput): Reminder[] {
  const { tasks, preferences, snoozes, from, to } = input
  const { leadMinutes, dayBefore } = preferences
  return [
    ...getSummaryReminders(input),
    ...(dayBefore ? getEveReminder(tasks, from, to) : []),
    ...getTaskReminders(tasks, snoozes, leadMinutes, from, to),
    ...getSnoozedReminders(tasks, snoozes, from, to),
  ]
}
