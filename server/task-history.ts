import { sql, type SQL } from 'drizzle-orm'
import { task } from './db/schema.ts'

interface NewTask {
  date: string
  done?: boolean
  /** Ngày gốc của lần lặp. Lần lặp chỉ có dòng riêng khi được tick, sửa hoặc dời. */
  seriesDate?: string | null
  /** Đã dời bao nhiêu lần, có khi hoàn tác một việc vừa xóa. */
  postponedCount?: number
}

/** Lịch sử của một việc vừa tạo. */
export const newTaskHistory = ({ date, done, seriesDate, postponedCount = 0 }: NewTask) => ({
  completedAt: done ? new Date() : null,
  postponedCount: postponedCount + (seriesDate && date > seriesDate ? 1 : 0),
})

/**
 * Lịch sử đi kèm một lần sửa việc, ghép vào `set`. So với giá trị đang có ngay trong câu UPDATE,
 * nên tick lại một việc đã xong không đổi lúc xong. Dời về ngày sớm hơn thì trừ lại một lần, để
 * bấm Hoàn tác không bị tính là đã dời.
 */
export function taskHistory({ date, done }: { date?: string; done?: boolean }) {
  const history: { completedAt?: SQL | null; postponedCount?: SQL } = {}
  if (done !== undefined) {
    history.completedAt = done
      ? sql`case when ${task.done} then ${task.completedAt} else now() end`
      : null
  }
  if (date !== undefined) {
    // Đổi ngày của cả chuỗi lặp lại là đổi lịch, không phải dời một việc.
    history.postponedCount = sql`case
      when ${task.repeat} is not null or ${task.date} = ${date}::date then ${task.postponedCount}
      when ${task.date} < ${date}::date then ${task.postponedCount} + 1
      else greatest(${task.postponedCount} - 1, 0)
    end`
  }
  return history
}
