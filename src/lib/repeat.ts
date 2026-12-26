import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  differenceInCalendarMonths,
} from 'date-fns'
import { getRepeatDays, type Repeat } from '../../shared/tasks.ts'
import type { DateKey, Task } from '../types.ts'
import { fromKey, shiftDays, toKey } from './date.ts'

interface DateRange {
  from: DateKey
  to: DateKey
}

const ADD: Record<string, (date: Date, amount: number) => Date> = {
  daily: addDays,
  weekly: addWeeks,
  // Tính từ ngày gốc nên việc ngày 31 rơi về 28, 30 ở tháng ngắn rồi trở lại 31.
  monthly: addMonths,
}

/** Ngày đầu tiên từ `date` mà kiểu lặp này rơi vào. */
export function alignToRepeat(date: DateKey, repeat: Repeat | null) {
  const days = repeat && getRepeatDays(repeat)
  if (!days) return date
  const weekday = fromKey(date).getDay()
  return shiftDays(date, Math.min(...days.map((day) => (day - weekday + 7) % 7)))
}

/** Các ngày mà chuỗi lặp lại rơi vào trong khoảng `range`, tính cả hai đầu. */
export function getRepeatDates(series: Task, { from, to }: DateRange) {
  if (!series.repeat) return []
  const start = fromKey(series.date)
  const end = series.repeatUntil && series.repeatUntil < to ? series.repeatUntil : to
  const weekdays = getRepeatDays(series.repeat)
  if (weekdays) {
    const dates: DateKey[] = []
    let date = from > series.date ? from : series.date
    for (; date <= end; date = shiftDays(date, 1)) {
      if (weekdays.includes(fromKey(date).getDay())) dates.push(date)
    }
    return dates
  }
  const days = differenceInCalendarDays(fromKey(from), start)
  const add = ADD[series.repeat]
  const perStep = series.repeat === 'weekly' ? 7 : 1
  const skipped =
    series.repeat === 'monthly'
      ? differenceInCalendarMonths(fromKey(from), start)
      : Math.floor(days / perStep)

  const dates: DateKey[] = []
  for (let index = Math.max(0, skipped); ; index++) {
    const date = toKey(add(start, index))
    if (date > end) return dates
    if (date >= from) dates.push(date)
  }
}

const slotKey = (seriesId: string | null, date: DateKey | null) => `${seriesId}@${date}`

/**
 * Đổi dữ liệu trên máy chủ thành danh sách việc theo ngày: mỗi chuỗi lặp lại được trải ra trong
 * các khoảng `ranges`, trừ những lần đã có dòng riêng (đã tick, sửa, dời hoặc xóa).
 */
export function expandTasks(rows: Task[], ranges: DateRange[]) {
  const seriesById = new Map(rows.filter((row) => row.repeat).map((row) => [row.id, row]))
  const taken = new Set(rows.map((row) => slotKey(row.seriesId, row.seriesDate)))

  const skipped = Map.groupBy(
    rows.filter((row) => row.cancelled && row.seriesDate),
    (row) => row.seriesId,
  )

  const real = rows
    .filter((row) => !row.repeat && !row.cancelled)
    .map((row): Task => ({
      ...row,
      repeat: seriesById.get(row.seriesId ?? '')?.repeat ?? null,
    }))

  const virtual = [...seriesById.values()].flatMap((series) => {
    const dates = new Set(ranges.flatMap((range) => getRepeatDates(series, range)))
    return [...dates]
      .filter((date) => !taken.has(slotKey(series.id, date)))
      .map((date): Task => ({
        ...series,
        id: slotKey(series.id, date),
        date,
        steps: series.steps.map((step) => ({ ...step, done: false })),
        done: false,
        seriesId: series.id,
        seriesDate: date,
        virtual: true,
        skippedDates: skipped.get(series.id)?.flatMap((row) => row.seriesDate ?? []),
      }))
  })

  return [...real, ...virtual]
}

/** Một lần của chuỗi còn tồn tại, nên sửa và xóa phải hỏi phạm vi. */
export const isOccurrence = (task: Task) => Boolean(task.seriesId && task.repeat)

/** Bỏ phần giao diện tự thêm, để lưu một lần lặp thành dòng riêng. */
export function toRow({ virtual: _virtual, skippedDates: _skippedDates, ...task }: Task): Task {
  return { ...task, repeat: null, repeatUntil: null }
}

/** Cắt chuỗi tại `date` và thay bằng `next`. Phải khớp với `POST /tasks/:id/split` ở máy chủ. */
export function splitSeries(rows: Task[], seriesId: string, date: DateKey, next: Task | null) {
  const isLater = (row: Task) =>
    row.seriesId === seriesId && row.seriesDate !== null && row.seriesDate >= date
  const continues = Boolean(next?.repeat)

  const kept = rows
    .filter((row) => !isLater(row) || row.done || (continues && row.cancelled))
    .filter((row) => row.id !== seriesId || row.date < date)
    .map((row) => {
      if (row.id === seriesId) return { ...row, repeatUntil: shiftDays(date, -1) }
      return next && continues && isLater(row) ? { ...row, seriesId: next.id } : row
    })
  return next ? [...kept, next] : kept
}
