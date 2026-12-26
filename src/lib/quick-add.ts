import { addMonths, addWeeks, endOfMonth, isValid, startOfMonth, startOfWeek } from 'date-fns'
import { toWeeklyRepeat, type Repeat } from '../../shared/tasks.ts'
import type { DateKey, TimeKey } from '../types.ts'
import { shiftDays, toKey, toTime } from './date.ts'
import { alignToRepeat } from './repeat.ts'
import { removeAccents } from './text.ts'

export interface QuickTask {
  /** Tên việc, đã bỏ phần ngày giờ. */
  title: string
  /** null là câu không nói ngày. */
  date: DateKey | null
  time: TimeKey | null
  repeat: Repeat | null
}

const PERIOD = 'sáng|trưa|chiều|tối|đêm|khuya'
/** Giờ dùng khi câu chỉ nói buổi. */
const PERIOD_TIMES: Record<string, TimeKey> = {
  sang: '08:00',
  trua: '12:00',
  chieu: '14:00',
  toi: '20:00',
  dem: '22:00',
  khuya: '22:00',
}
const WEEKDAYS = ['chu nhat', 'hai', 'ba', 'tu', 'nam', 'sau', 'bay']
const NUMBERS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười']
const AMOUNT = `\\d{1,3}|${NUMBERS.slice(1).join('|')}`
const WEEKDAY = `(?:thứ\\s*(?:[2-7]|hai|ba|tư|bốn|năm|sáu|bảy)|t[2-7]|chủ\\s+nhật|cn)`
const NEXT = 'sau|tới'
const EVERY_WEEK = '(?:mỗi|h[ằàa]ng)\\s+tuần'
/** Giờ viết bằng chữ, chỉ hiểu khi có buổi theo sau: "ba giờ chiều". */
const HOUR_WORDS = [...NUMBERS, 'mười một', 'mười hai']
/** Số giờ đứng sau các chữ này là khoảng thời gian, không phải giờ hẹn. */
const NOT_DURATION = '(?<!(?:trong|suốt|mất|vòng|cách|mỗi|cứ|sau)\\s)'
/** "10 phút", "10ph", "10p". */
const MINUTE = `\\s*(?:phút|ph|p)(?![\\p{L}\\p{N}])`

/** Đánh dấu chỗ vừa lấy ra, để biết chữ chỉ buổi có đứng cạnh ngày giờ hay không. */
const TAKEN = '\u0001'
const KEPT = '\u0002'

const plain = (text = '') => removeAccents(text).toLowerCase().replace(/\s+/g, ' ')
const toAmount = (text: string) =>
  Number(text) || NUMBERS.findIndex((word) => plain(word) === plain(text))
const formatTime = (hour: number, minute: number): TimeKey =>
  `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

/** Thứ trong tuần theo Date.getDay(), từ "thứ 6", "T6", "thứ sáu", "CN". */
function toWeekday(text: string) {
  const word = plain(text).replace(/^(thu|t)\s*(?=[2-7]|\p{L})/u, '')
  if (word === 'cn') return 0
  if (word === 'bon') return 3
  return /\d/.test(word) ? Number(word) - 1 : WEEKDAYS.indexOf(word)
}

/** Từ hai thứ trở lên trong một câu: "thứ 2, 4, 6", "T3 và T5", "thứ 2 đến thứ 6". */
function findWeekdays(text: string, compile: (source: string) => RegExp) {
  const digit = '[2-7](?!\\d|\\s*(?:[hg](?!\\p{L})|:|/|giờ|tháng))'
  const word = 'hai|ba|tư|bốn|năm|sáu|bảy'
  const list = `${WEEKDAY}(?:\\s*(?:,\\s*và|,|và|-|\\s)\\s*(?:${WEEKDAY}|${digit}))+`
  // Chữ không có "thứ" đứng trước thì phải đủ ba thứ, để "thứ hai, ba mẹ về" không bị hiểu nhầm.
  const words = `thứ\\s+(?:${word})(?:\\s*(?:,\\s*và|,|và)\\s*(?:${word})){2,}`
  const range = `(${WEEKDAY})\\s*(?:-|–|đến|tới)\\s*(${WEEKDAY}|${digit})(?!\\s*[-,])`
  const match = compile(
    `(?:(mỗi|${EVERY_WEEK})\\s+)?(?:(?:vào|từ)\\s+)?(?:${range}|(${words}|${list}))(?:\\s+(${EVERY_WEEK})|\\s+tuần\\s+(này|${NEXT}))?`,
  ).exec(text)
  if (!match) return null

  const [phrase, before, first, last, listed, after, week] = match
  const names = listed?.match(new RegExp(`${WEEKDAY}|${removeAccents(WEEKDAY)}|[2-7]|${word}|${removeAccents(word)}`, 'giu'))
  const days =
    names?.map((name) => toWeekday(/^(thu|chu|cn|t\d)/.test(plain(name)) ? name : `thứ ${name}`)) ?? []
  if (first) {
    const end = toWeekday(last)
    for (let day = toWeekday(first); days.length < 7; day = (day + 1) % 7) {
      days.push(day)
      if (day === end) break
    }
  }
  const isHabit = Boolean(before || after) || compile(EVERY_WEEK).test(text) || (Boolean(listed) && new Set(days).size > 2)
  return {
    days,
    index: match.index,
    length: phrase.length,
    repeats: isHabit && !week,
    nextWeek: Boolean(week) && plain(week) !== 'nay',
  }
}

/**
 * Giờ theo buổi. Không nói buổi thì 1 đến 5 giờ hiểu là chiều, vì ít ai hẹn việc lúc rạng sáng.
 * Viết "03:00" thì giữ đúng 3 giờ sáng. Trả về 24 khi là nửa đêm cuối ngày.
 */
function toHour24(text: string, period: string) {
  const hour = Number(text)
  switch (period) {
    case 'sang':
      return hour
    case 'trua':
      return hour <= 3 ? hour + 12 : hour
    case 'chieu':
      return hour < 12 ? hour + 12 : hour
    case 'toi':
    case 'dem':
    case 'khuya':
      return hour >= 5 && hour <= 12 ? hour + 12 : hour
    default:
      return hour >= 1 && hour <= 5 && text.length === 1 ? hour + 12 : hour
  }
}

/**
 * Tách ngày, giờ, lặp lại khỏi một câu như "mai 3h chiều nộp báo cáo". Chạy bằng quy tắc, ngay trên
 * máy người dùng. Không thấy ngày giờ nào, hoặc tách xong không còn tên việc, thì trả về null.
 *
 * `date` là ngày đang xem, dùng khi câu chỉ nói giờ.
 */
export function parseQuickTask(input: string, now: Date, viewedDate = toKey(now)): QuickTask | null {
  const today = toKey(now)
  let text = input.normalize('NFC').trim()
  // Câu không có dấu nào thì so với mẫu cũng bỏ dấu. Có dấu thì phải đúng dấu, để "sang", "tôi",
  // "mãi" không bị hiểu thành sáng, tối, mai.
  const hasAccents = removeAccents(text) !== text
  const compile = (source: string) =>
    new RegExp(
      `(?<![\\p{L}\\p{N}])(?:${hasAccents ? source : removeAccents(source)})(?![\\p{L}\\p{N}])`,
      'iu',
    )

  let date: DateKey | null = null
  let time: TimeKey | null = null
  let repeat: Repeat | null = null
  let clock: { hour: string; minute: number; period: string } | null = null
  const kept: string[] = []

  /** Tìm mẫu và bỏ khỏi câu. `accept` trả về false là không nhận, câu giữ nguyên. */
  const take = (
    source: string,
    accept: (match: RegExpExecArray) => boolean | void,
    lead = 'vào|trước|hạn|từ',
  ) => {
    const match = compile(`(?:(?:${lead})\\s+)*(?:${source})`).exec(text)
    if (!match || accept(match) === false) return
    text = text.slice(0, match.index) + TAKEN + text.slice(match.index + match[0].length)
  }
  /** Chỉ nhận ngày đầu tiên. */
  const takeDate = (source: string, read: (match: RegExpExecArray) => DateKey | null) => {
    if (date) return
    take(source, (match) => {
      date = read(match)
      return date !== null
    })
  }

  take(
    `(?:sau\\s+)?(${AMOUNT})\\s*(phút|ph|p|tiếng|giờ|h)(\\s+rưỡi)?\\s+nữa`,
    ([, amount, unit, half]) => {
      const minutes = plain(unit).startsWith('p') ? toAmount(amount) : toAmount(amount) * 60 + (half ? 30 : 0)
      const at = new Date(now.getTime() + minutes * 60_000)
      date = toKey(at)
      time = toTime(at)
    },
  )

  // "thứ 2, 4, 6" là lặp hằng tuần. Hai thứ, hay "T2 đến T6", có thể chỉ là một lần ("thứ 7, chủ
  // nhật về quê"), nên phải có "mỗi" hoặc "hằng tuần" mới lặp. Không lặp thì chọn ngày gần nhất và
  // giữ nguyên câu, để không mất các thứ còn lại.
  const weekdays = findWeekdays(text, compile)
  const nextFrom = (from: DateKey) => (weekdays ? alignToRepeat(from, `weekly:${weekdays.days.join(',')}`) : from)
  if (weekdays?.repeats) {
    repeat = toWeeklyRepeat(weekdays.days)
    text = text.slice(0, weekdays.index) + TAKEN + text.slice(weekdays.index + weekdays.length)
    take(EVERY_WEEK, () => {})
  } else if (weekdays) {
    date = nextFrom(weekdays.nextWeek ? shiftDays(toKey(startOfWeek(now, { weekStartsOn: 1 })), 7) : today)
  }
  const hasManyWeekdays = weekdays !== null
  if (!hasManyWeekdays) {
    take(`(?:mỗi|h[ằàa]ng)\\s+ngày(?!\\s*\\d{1,2}(?!\\s*(?:h|g|:|giờ|\\d)))|ngày\\s+nào\\s+cũng`, () => void (repeat = 'daily'))
    if (!repeat) take(`(?:mỗi|h[ằàa]ng)(?=\\s+(?:${PERIOD}))`, () => void (repeat = 'daily'))
    if (!repeat) take(`(?<=(?:${PERIOD})\\s)nào(?:\\s+cũng)?`, () => void (repeat = 'daily'))
    if (!repeat) take(`mỗi(?=\\s+${WEEKDAY})`, () => void (repeat = 'weekly'))
    if (!repeat) take(`(?:mỗi|h[ằàa]ng)\\s+tuần`, () => void (repeat = 'weekly'))
    if (!repeat) take(`(?:mỗi|h[ằàa]ng)\\s+tháng`, () => void (repeat = 'monthly'))
  }

  const notLunar = '(?!\\s*(?:âm|al)(?!\\p{L}))'
  const buildDate = (day: number, month: number, year?: string) => {
    const build = (value: number) => {
      const built = new Date(value, month - 1, day)
      return isValid(built) && built.getMonth() === month - 1 && built.getDate() === day
        ? toKey(built)
        : null
    }
    if (year) return build(Number(year) + (year.length === 2 ? 2000 : 0))
    const thisYear = build(now.getFullYear())
    return thisYear && thisYear >= today ? thisYear : build(now.getFullYear() + 1)
  }

  takeDate(
    `(ngày\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?${notLunar}`,
    ([, prefix, day, month, year]) => {
      // "1/2 viên", "24/7" không phải ngày, trừ khi viết rõ chữ "ngày".
      const isFraction = !year && (Number(day) < Number(month) && Number(month) <= 4)
      if (!prefix && (isFraction || (day === '24' && month === '7'))) return null
      return buildDate(Number(day), Number(month), year)
    },
  )
  takeDate(
    `(?<!(?:mùng|mồng)\\s)(?:ngày\\s+)?(\\d{1,2})\\s+tháng\\s+(\\d{1,2})(?:(?:\\s+năm)?\\s+(\\d{4}))?(?!\\s+lần)${notLunar}`,
    ([, day, month, year]) => buildDate(Number(day), Number(month), year),
  )
  takeDate(
    `ngày\\s+(\\d{1,2})(?:\\s+tháng\\s+(này|${NEXT}))?(?!\\s*(?:/|tháng|\\d))${notLunar}`,
    ([, day, which]) => {
      const first = startOfMonth(now)
      // Tháng này đã qua ngày đó, hoặc không có ngày đó, thì sang tháng gần nhất có.
      for (let offset = which && plain(which) !== 'nay' ? 1 : 0; offset < 12; offset++) {
        const month = addMonths(first, offset)
        const built = new Date(month.getFullYear(), month.getMonth(), Number(day))
        if (built.getMonth() !== month.getMonth() || Number(day) < 1) continue
        if (toKey(built) >= today) return toKey(built)
      }
      return null
    },
  )
  takeDate(`(?:sau\\s+)?(${AMOUNT})\\s+(ngày|tuần|tháng)\\s+nữa`, ([, amount, unit]) => {
    const count = toAmount(amount)
    if (plain(unit) === 'ngay') return shiftDays(today, count)
    return toKey(plain(unit) === 'tuan' ? addWeeks(now, count) : addMonths(now, count))
  })

  const monday = startOfWeek(now, { weekStartsOn: 1 })
  const inWeek = (day: number, weeks: number) =>
    shiftDays(toKey(monday), ((day + 6) % 7) + weeks * 7)
  if (!hasManyWeekdays) {
    takeDate(
      `(?<!(?:lần|buổi|bài|người|tập|cuốn|chương|phần|vòng|đợt|đứa|cái|con|căn)\\s)(${WEEKDAY})(?:\\s+(tuần\\s+(?:này|${NEXT})|này|${NEXT}))?(?!\\s+(?:tuần\\s+)?(?:trước|qua)(?!\\p{L}))`,
      ([, name, which]) => {
        const day = toWeekday(name)
        const upcoming = inWeek(day, 0) >= today ? inWeek(day, 0) : inWeek(day, 1)
        const when = plain(which)
        if (when === 'tuan sau' || when === 'tuan toi' || when === 'sau') return inWeek(day, 1)
        return when === 'toi' && upcoming === today ? shiftDays(today, 7) : upcoming
      },
    )
  }
  takeDate(`cuối\\s+tuần(?:\\s+(này|${NEXT}))?(?!\\s+(?:trước|qua))`, ([, which]) => {
    if (which && plain(which) !== 'nay') return inWeek(6, 1)
    return inWeek(6, 0) >= today ? inWeek(6, 0) : today
  })
  takeDate(`(?:đầu\\s+)?tuần\\s+(?:${NEXT})`, () => inWeek(1, 1))
  takeDate(`cuối\\s+tháng(?:\\s+(này|${NEXT}))?(?!\\s+(?:trước|qua|\\d))`, ([, which]) =>
    toKey(endOfMonth(which && plain(which) !== 'nay' ? addMonths(now, 1) : now)),
  )
  takeDate(`(?:đầu\\s+)?tháng\\s+(?:${NEXT})`, () => toKey(startOfMonth(addMonths(now, 1))))
  takeDate(`(?:hôm|ngày|bữa)\\s+nay|(?<=(?:${PERIOD})\\s)nay`, () => today)
  takeDate(`(?:ngày|bữa)\\s+(?:kia|mốt)|(?<=(?:${PERIOD})\\s)mốt`, () => shiftDays(today, 2))
  takeDate(
    `(?<!(?:hoa|cành|cây|sao|khuyến|bánh)\\s)((?:ngày|hôm|bữa)\\s+)?mai(?!\\s+(?:sau|này|mối|táng))`,
    (match) => {
      const word = match[0].slice(-3)
      const before = text.slice(0, match.index).trim()
      const after = text.slice(match.index + match[0].length)
      // "gặp Mai", "Mai Anh": viết hoa giữa câu, hoặc đi kèm một chữ viết hoa, là tên người.
      const isName =
        !match[1] &&
        word === 'Mai' &&
        (/^\s+\p{Lu}/u.test(after) || (before !== '' && !compile(PERIOD).test(before.split(/\s/).at(-1) ?? '')))
      return isName ? null : shiftDays(today, 1)
    },
  )

  text = text.replace(
    compile(
      `${NOT_DURATION}(${HOUR_WORDS.slice(1).toReversed().join('|')})(?=\\s+giờ(?:\\s+(?:rưỡi|(?:kém\\s+)?\\d{1,2}))?\\s+(?:${PERIOD}))`,
    ),
    (word) => String(HOUR_WORDS.findIndex((item) => plain(item) === plain(word))),
  )

  if (!time) {
    // Khoảng giờ: lấy giờ bắt đầu, giữ nguyên chữ trong tên việc để không mất giờ kết thúc.
    const range = compile(
      `(?:từ\\s+)?(\\d{1,2})(?:(?:h|:|\\s*giờ\\s*)(?:(\\d{2})(?:${MINUTE})?)?)?\\s*(?:-|–|đến|tới)\\s*\\d{1,2}(?:\\s*giờ|h(?:\\d{2}(?:${MINUTE})?)?|:\\d{2})(?:\\s+(${PERIOD}))?`,
    ).exec(text)
    if (range && Number(range[1]) <= 23) {
      clock = { hour: range[1], minute: Number(range[2] ?? 0), period: plain(range[3]) }
      kept.push(range[0])
      text = text.slice(0, range.index) + KEPT + text.slice(range.index + range[0].length)
    } else {
      take(
        `${NOT_DURATION}(?:(\\d{1,2})(?:h|\\s+giờ|giờ|g(?=\\s+(?:${PERIOD})))(?:(\\d{2})|\\s*(\\d{1,2})(?=${MINUTE})|\\s+(\\d{2})(?=\\s*$|\\s*${TAKEN})|\\s+(rưỡi)|\\s+kém\\s+(\\d{1,2}))?(?:${MINUTE})?|(\\d{1,2})[:g](\\d{2}))(?!\\s+đồng\\s+hồ)`,
        (match) => {
          const [, hour, joined, withUnit, spaced, half, before, colonHour, colonMinute] = match
          const shown = hour ?? colonHour
          const minute = half ? 30 : Number(joined ?? withUnit ?? spaced ?? colonMinute ?? 0)
          if (Number(shown) > 24 || minute > 59 || Number(before ?? 0) > 59) return false
          // "đọc 24h trong đời", "mở cửa 24h" là cả ngày. "trước 24h", "tối nay 24h" mới là nửa đêm.
          const saysWhen = date || /^\p{L}/u.test(match[0]) || compile(`^\\s+(?:${PERIOD})`).test(text.slice(match.index + match[0].length))
          if (shown === '24' && !saysWhen) return false
          clock = { hour: shown, minute: before ? -Number(before) : minute, period: '' }
        },
        'vào|lúc|hồi|khoảng|từ|trước',
      )
    }
  }

  // Chữ chỉ buổi chỉ tính khi đứng cạnh ngày giờ: "tối mai", "8h tối". "Mua đồ ăn sáng" thì không.
  let period = ''
  const near = new RegExp(
    compile(`(?:buổi\\s+)?(${PERIOD})(?=[\\s,]*${TAKEN})`).source +
      '|' +
      // Không dấu thì "toi", "sang" sau ngày thường là "tôi", "sang".
      `(?<=${TAKEN}[\\s,]*)${compile(`(?:buổi\\s+)?(${hasAccents ? PERIOD : 'trưa|chiều|đêm|khuya'})`).source}`,
    'iu',
  )
  const nearClock = compile(`(${PERIOD})`)
  const nearMatch = near.exec(text) ?? (clock && !hasAccents ? nearClock.exec(text) : null)
  if (nearMatch) {
    period = plain(nearMatch[1] ?? nearMatch[2])
    text = text.slice(0, nearMatch.index) + TAKEN + text.slice(nearMatch.index + nearMatch[0].length)
  }

  // TypeScript không thấy các biến này được gán trong hàm ở trên.
  const found = clock as { hour: string; minute: number; period: string } | null
  if (found) {
    let minutes = toHour24(found.hour, found.period || period) * 60 + found.minute
    if (minutes < 0) minutes += 24 * 60
    if (minutes >= 24 * 60) {
      minutes -= 24 * 60
      date = shiftDays(date ?? viewedDate, 1)
    }
    time = formatTime(Math.floor(minutes / 60), minutes % 60)
  } else if (period && !time) {
    time = PERIOD_TIMES[period]
    // "chiều nay" gõ lúc 3 giờ chiều: giờ mặc định đã qua, nên chỉ giữ ngày.
    if (date === today && !repeat && time < toTime(now)) time = null
  }

  if (weekdays) {
    date ??= nextFrom(today)
    // Hôm nay đúng thứ nhưng đã qua giờ thì tính từ lần sau.
    if (date === today && time && time < toTime(now)) date = nextFrom(shiftDays(today, 1))
  }
  if (!date && !time && !repeat) return null
  // "7h họp" ghi lúc 10 giờ sáng thì là 7 giờ của ngày mai.
  if (!date && !repeat && time && viewedDate === today && time < toTime(now)) {
    date = shiftDays(today, 1)
  }

  const title = text
    .replaceAll(KEPT, () => kept.shift() ?? '')
    .replaceAll(TAKEN, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[\s,.;:–-]+|[\s,;:–-]+$/gu, '')
    .replace(compile('^nhắc\\s+(?:tôi|mình|tui|tớ|em)'), '')
    .trim()
  if (!title) return null
  return { title: title[0].toUpperCase() + title.slice(1), date, time, repeat }
}
