import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  differenceInCalendarMonths,
} from 'date-fns'
import type { Repeat } from '../../shared/tasks.ts'
import type { DateKey, Task } from '../types.ts'
import { fromKey, shiftDays, toKey } from './date.ts'

interface DateRange {
  from: DateKey
  to: DateKey
}

const ADD: Record<Repeat, (date: Date, amount: number) => Date> = {
  daily: addDays,
  weekly: addWeeks,
  // Tính từ ngày gốc nên việc ngày 31 rơi về 28, 30 ở tháng ngắn rồi trở lại 31.
  monthly: addMonths,
}

/** Các ngày mà chuỗi lặp lại rơi vào trong khoảng `range`, tính cả hai đầu. */
export function getRepeatDates(series: Task, { from, to }: DateRange) {
  if (!series.repeat) return []
  const start = fromKey(series.date)
  const end = series.repeatUntil && series.repeatUntil < to ? series.repeatUntil : to
  const days = differenceInCalendarDays(fromKey(from), start)
  const skipped = {
    daily: days,
    weekly: Math.floor(days / 7),
    monthly: differenceInCalendarMonths(fromKey(from), start),
  }[series.repeat]

  const dates: DateKey[] = []
  for (let index = Math.max(0, skipped); ; index++) {
    const date = toKey(ADD[series.repeat](start, index))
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
