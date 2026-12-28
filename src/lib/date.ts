import { addDays, differenceInCalendarDays, format, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import type { DateKey, TimeKey } from '../types.ts'

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']

/** Các thứ trong tuần, bắt đầu từ Thứ hai. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export const toKey = (date: Date): DateKey => format(date, 'yyyy-MM-dd')

export const toTime = (date: Date): TimeKey => format(date, 'HH:mm')

export const fromKey = (key: DateKey) => parseISO(key)

export const weekdayName = (day: number) => WEEKDAYS[day]

export const weekdayShort = (day: number) => (day === 0 ? 'CN' : `T${day + 1}`)

/** "Thứ sáu, 25 tháng 12" */
export const formatDay = (key: DateKey) => {
  const day = fromKey(key)
  return `${weekdayName(day.getDay())}, ${day.getDate()} tháng ${day.getMonth() + 1}`
}

/** "25-12-2026" */
export const formatDashed = (key: DateKey) => format(fromKey(key), 'dd-MM-yyyy')

/** "Thứ sáu, 25 tháng 12, 2026" */
export const formatFullDay = (key: DateKey) => `${formatDay(key)}, ${key.slice(0, 4)}`

export const shiftDays = (key: DateKey, amount: number) => toKey(addDays(fromKey(key), amount))

/** "Hôm nay", "Ngày mai", còn lại là thứ và ngày. */
export const formatRelative = (key: DateKey, today: DateKey) =>
  key === today ? 'Hôm nay' : key === shiftDays(today, 1) ? 'Ngày mai' : formatDay(key)

/** Số ngày từ hôm nay tới một ngày, đã qua thì là số âm. */
export const countDays = (key: DateKey, today: DateKey) =>
  differenceInCalendarDays(fromKey(key), fromKey(today))

/** Còn bao lâu: "Hôm nay", "3 ngày", đã qua thì "Quá 2 ngày". */
export const formatCountdown = (key: DateKey, today: DateKey) => {
  const days = countDays(key, today)
  return days === 0 ? 'Hôm nay' : days > 0 ? `${days} ngày` : `Quá ${-days} ngày`
}

/** Tách số và đơn vị để hiện hai cỡ chữ. Tròn giờ thì chỉ có phần giờ. */
export const splitMinutes = (minutes: number) =>
  [
    { value: String(Math.floor(minutes / 60)), unit: 'giờ' },
    { value: String(minutes % 60), unit: 'phút' },
  ].filter(({ value, unit }) => value !== '0' || (minutes === 0 && unit === 'phút'))

/** "1 giờ 10 phút", tròn giờ thì "2 giờ". */
export const formatMinutes = (minutes: number) =>
  splitMinutes(minutes)
    .map(({ value, unit }) => `${value} ${unit}`)
    .join(' ')

export const formatShort = (key: DateKey) => format(fromKey(key), 'dd/MM/yyyy')

/** "Hôm nay", "Ngày mai", còn lại là "T5, 24/12/2026". Dài gần bằng nhau để vừa ô có cỡ cố định. */
export const formatRelativeCompact = (key: DateKey, today: DateKey) =>
  key === today || key === shiftDays(today, 1)
    ? formatRelative(key, today)
    : `${weekdayShort(fromKey(key).getDay())}, ${formatShort(key)}`

/** "Ngày mai, 27/12", khác năm nay thì "Thứ sáu, 01/01/2027". */
export const formatRelativeShort = (key: DateKey, today: DateKey) => {
  const name = key === today || key === shiftDays(today, 1)
    ? formatRelative(key, today)
    : weekdayName(fromKey(key).getDay())
  return `${name}, ${format(fromKey(key), key.slice(0, 4) === today.slice(0, 4) ? 'dd/MM' : 'dd/MM/yyyy')}`
}

export const formatMonth = (date: Date) => `Tháng ${date.getMonth() + 1}, ${date.getFullYear()}`

/** Bảy ngày của tuần có ngày này, bắt đầu từ Thứ hai. */
export function getWeek(key: DateKey) {
  const monday = toKey(startOfWeek(fromKey(key), { weekStartsOn: 1 }))
  return WEEK_ORDER.map((_, index) => shiftDays(monday, index))
}

/** Luôn trả về 6 tuần (42 ngày) để lưới không đổi chiều cao khi chuyển tháng. */
export function monthGrid(month: Date) {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 })
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

/** Hiểu các cách gõ giờ quen thuộc: 8, 830, 8:30, 8h30. Trả về null nếu không phải giờ hợp lệ. */
export function parseTime(text: string): TimeKey | null {
  const match = /^(\d{1,2}?)[:h.]?(\d{2})?$/.exec(text.trim())
  if (!match) return null
  const [hour, minute] = [Number(match[1]), Number(match[2] ?? 0)]
  if (hour > 23 || minute > 59) return null
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
