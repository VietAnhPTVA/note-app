import { getRepeatDays, MAX_NOTE_LENGTH, REPEATS, toWeeklyRepeat, type Repeat } from '../../shared/tasks.ts'

/** Phần của một việc có chỗ chứa trong sự kiện Google. */
export interface SyncedFields {
  title: string
  date: string
  time: string | null
  note: string
  done: boolean
  repeat: Repeat | null
  repeatUntil: string | null
  /** Lần lặp đã bị xóa riêng. */
  cancelled: boolean
}

export interface LocalFields extends SyncedFields {
  seriesId: string | null
  /** Phòng thi và số báo danh. Chỉ đưa lên, không đọc ngược về. */
  place: string
  /** Số phút làm bài của kỳ thi, null là để độ dài mặc định. Cũng chỉ đưa lên. */
  duration: number | null
}

interface EventTime {
  date?: string | null
  dateTime?: string | null
  timeZone?: string
}

/** Các trường app dùng của một sự kiện. Sự kiện đã xóa có thể chỉ còn id. */
export interface GoogleEvent {
  id: string
  status?: string
  summary?: string
  description?: string
  location?: string
  start?: EventTime
  end?: EventTime
  recurrence?: string[]
  recurringEventId?: string
  originalStartTime?: EventTime
  extendedProperties?: { private?: Record<string, string> }
}

export const SYNCED_KEYS = [
  'title',
  'date',
  'time',
  'note',
  'done',
  'repeat',
  'repeatUntil',
  'cancelled',
] as const
export const LOCAL_KEYS = [...SYNCED_KEYS, 'place', 'duration'] as const

export const DEFAULT_MINUTES = 30
const DONE_MARK = '✓'
const UNTITLED = '(Không có tiêu đề)'
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const MINUTE_MS = 60_000

/* Ngày giờ. Việc lưu ngày giờ theo giờ địa phương, nên tính trên UTC để không lệch theo máy chủ. */

const utc = (date: string, time = '00:00') => new Date(`${date}T${time}:00Z`)

export function shiftDate(date: string, days: number) {
  const next = utc(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next.toISOString().slice(0, 10)
}

/** Cùng cách với `addMonths` ở giao diện: ngày 31 rơi về cuối tháng ngắn. */
function shiftMonths(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10)
}

export function toLocal(instant: Date, timeZone: string) {
  const [date, time] = instant
    .toLocaleString('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'short' })
    .split(' ')
  return { date, time }
}

function toInstant(date: string, time: string, timeZone: string) {
  const wall = utc(date, time).getTime()
  const offsetAt = (instant: number) => {
    const local = toLocal(new Date(instant), timeZone)
    return utc(local.date, local.time).getTime() - instant
  }
  // Lần hai để đúng cả khi giờ mùa hè đổi trong khoảng lệch.
  return new Date(wall - offsetAt(wall - offsetAt(wall)))
}

const compact = (iso: string) => iso.replace(/[-:]|\.\d{3}/g, '')

/** Ngày địa phương mà lần lặp này vốn rơi vào, trước khi bị dời. */
export function getOriginalDate({ originalStartTime }: GoogleEvent, timeZone: string) {
  if (originalStartTime?.dateTime) {
    return toLocal(new Date(originalStartTime.dateTime), timeZone).date
  }
  return originalStartTime?.date ?? null
}

/* Việc thành sự kiện */

/** Google bỏ qua tháng không có ngày 31, còn app dồn về cuối tháng, nên phải ghi rõ "ngày cuối cùng còn khớp". */
function monthlyRule(day: number) {
  if (day <= 28) return ''
  const days = Array.from({ length: day - 27 }, (_, index) => 28 + index)
  return `;BYMONTHDAY=${days.join(',')};BYSETPOS=-1`
}

function toRecurrence({ repeat, repeatUntil, date, time }: SyncedFields, timeZone: string) {
  if (!repeat) return []
  const weekdays = getRepeatDays(repeat)
  const day = weekdays
    ? `;BYDAY=${weekdays.map((item) => WEEKDAYS[item]).join(',')}`
    : repeat === 'monthly'
      ? monthlyRule(Number(date.slice(8)))
      : ''
  // UNTIL phải cùng kiểu với giờ bắt đầu: ngày trơn, hoặc giờ UTC.
  const end =
    repeatUntil &&
    (time
      ? compact(toInstant(repeatUntil, '23:59', timeZone).toISOString())
      : compact(repeatUntil))
  return [`RRULE:FREQ=${weekdays ? 'WEEKLY' : repeat.toUpperCase()}${day}${end ? `;UNTIL=${end}` : ''}`]
}

function toTimes(date: string, time: string | null, minutes: number, timeZone: string) {
  // Đổi giữa cả ngày và có giờ thì phải xóa hẳn kiểu cũ.
  if (!time) {
    return {
      start: { date, dateTime: null },
      end: { date: shiftDate(date, 1), dateTime: null },
    }
  }
  const end = new Date(utc(date, time).getTime() + minutes * MINUTE_MS).toISOString().slice(0, 19)
  return {
    start: { date: null, dateTime: `${date}T${time}:00`, timeZone },
    end: { date: null, dateTime: end, timeZone },
  }
}

/** Phần của sự kiện cần gửi khi các trường `keys` đổi. Không gửi thừa để giữ nguyên thứ sửa ở Google. */
export function writeEvent(
  fields: LocalFields,
  keys: readonly (keyof LocalFields)[],
  { timeZone, minutes }: { timeZone: string; minutes: number },
) {
  const has = (...names: (keyof LocalFields)[]) => names.some((name) => keys.includes(name))
  return {
    ...(has('title', 'done') && {
      summary: fields.done ? `${DONE_MARK} ${fields.title}` : fields.title,
    }),
    ...(has('note') && { description: fields.note }),
    ...(has('place') && { location: fields.place }),
    ...(has('date', 'time', 'duration') && toTimes(fields.date, fields.time, minutes, timeZone)),
    ...(has('date', 'time', 'repeat', 'repeatUntil') &&
      fields.repeat && { recurrence: toRecurrence(fields, timeZone) }),
    ...(has('cancelled') && { status: fields.cancelled ? 'cancelled' : 'confirmed' }),
  }
}

/* Sự kiện thành việc */

const weekdayOf = (date: string) => utc(date).getUTCDay()

/** Nhiều thứ trong tuần. Google tính cả ngày bắt đầu là một lần, nên ngày đó phải thuộc các thứ này. */
function readWeekdays(frequency: Repeat, rule: Record<string, string | undefined>, date: string) {
  const { BYDAY, ...others } = rule
  const days = BYDAY?.split(',').map((name) => WEEKDAYS.indexOf(name)) ?? []
  const isPlain = frequency === 'weekly' && days.length > 1 && Object.keys(others).length === 0
  return isPlain && !days.includes(-1) && days.includes(weekdayOf(date)) ? days : null
}

/** Ngày của lần thứ `steps` sau `date`. */
function shiftWeekdays(date: string, days: number[], steps: number) {
  const perWeek = new Set(days).size
  let next = shiftDate(date, Math.floor(steps / perWeek) * 7)
  for (let left = steps % perWeek; left > 0; ) {
    next = shiftDate(next, 1)
    if (days.includes(weekdayOf(next))) left--
  }
  return next
}

/** Trả về null khi app không có kiểu lặp lại này, ví dụ hai tuần một lần. */
function readRecurrence(lines: string[], date: string, timeZone: string) {
  if (lines.length === 0) return { repeat: null, repeatUntil: null }
  if (lines.length > 1 || !lines[0].startsWith('RRULE:')) return null

  const { FREQ, INTERVAL, UNTIL, COUNT, WKST: _weekStart, ...rest } = Object.fromEntries(
    lines[0]
      .slice('RRULE:'.length)
      .split(';')
      .map((part) => part.split('=')),
  ) as Record<string, string | undefined>
  const frequency = REPEATS.find((item) => item.toUpperCase() === FREQ)
  if (!frequency || (INTERVAL && INTERVAL !== '1')) return null

  const day = Number(date.slice(8))
  const by = Object.entries(rest)
    .map(([key, value]) => `;${key}=${value}`)
    .join('')
  const sameDay = {
    daily: [],
    weekly: [`;BYDAY=${WEEKDAYS[utc(date).getUTCDay()]}`],
    monthly: [`;BYMONTHDAY=${day}`, monthlyRule(day)],
  }[frequency] as string[]
  const weekdays = readWeekdays(frequency, rest, date)
  if (by && !sameDay.includes(by) && !weekdays) return null
  const repeat = weekdays ? toWeeklyRepeat(weekdays) : frequency

  let repeatUntil: string | null = null
  if (UNTIL) {
    const day = `${UNTIL.slice(0, 4)}-${UNTIL.slice(4, 6)}-${UNTIL.slice(6, 8)}`
    repeatUntil = UNTIL.endsWith('Z')
      ? toLocal(utc(day, `${UNTIL.slice(9, 11)}:${UNTIL.slice(11, 13)}`), timeZone).date
      : day
  } else if (COUNT) {
    const steps = Number(COUNT) - 1
    if (weekdays) repeatUntil = shiftWeekdays(date, weekdays, steps)
    else if (frequency === 'monthly') repeatUntil = shiftMonths(date, steps)
    else repeatUntil = shiftDate(date, steps * (frequency === 'weekly' ? 7 : 1))
  }
  return { repeat, repeatUntil }
}

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&amp;': '&',
}

/** Mô tả sửa trên web của Google là HTML, còn mô tả của việc là chữ thường. */
function readDescription(description = '') {
  const isHtml = /<(br|p|div|span|a|b|i|u|ul|ol|li|strong|em|html-blob)\b[^>]*>/i.test(description)
  const text = isHtml
    ? description
        .replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&(nbsp|lt|gt|quot|#39|amp);/g, (entity) => ENTITIES[entity])
    : description
  return text.trim().slice(0, MAX_NOTE_LENGTH)
}

export function readEvent(event: GoogleEvent, timeZone: string) {
  const start = event.start?.dateTime
    ? toLocal(new Date(event.start.dateTime), timeZone)
    : { date: event.start?.date ?? '', time: null }
  const recurrence = readRecurrence(event.recurrence ?? [], start.date, timeZone)

  const summary = event.summary?.trim() ?? ''
  const isMarked = summary.startsWith(DONE_MARK)
  const title = isMarked ? summary.slice(DONE_MARK.length).trim() : summary

  const length =
    event.start?.dateTime && event.end?.dateTime
      ? (Date.parse(event.end.dateTime) - Date.parse(event.start.dateTime)) / MINUTE_MS
      : DEFAULT_MINUTES
  const fields: SyncedFields = {
    title: title.slice(0, 200) || UNTITLED,
    ...start,
    note: readDescription(event.description),
    // Cả chuỗi lặp lại thì không có trạng thái xong, chỉ từng lần mới có.
    done: isMarked && !event.recurrence?.length,
    repeat: recurrence?.repeat ?? null,
    repeatUntil: recurrence?.repeatUntil ?? null,
    cancelled: event.status === 'cancelled',
  }
  return { fields, minutes: Math.round(length), unsupported: recurrence === null }
}
