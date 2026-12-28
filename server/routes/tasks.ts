import { and, eq, getTableColumns, gte, isNotNull, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { MAX_EXAM_MINUTES, MAX_SHORT_LENGTH } from '../../shared/courses.ts'
import { NO_LEAD, TASK_LEAD_MINUTES } from '../../shared/reminders.ts'
import {
  DEFAULT_LABEL_IDS,
  isRepeat,
  MAX_NOTE_LENGTH,
  MAX_STEPS,
  PRIORITIES,
} from '../../shared/tasks.ts'
import { expandTasks, toRow } from '../../src/lib/repeat.ts'
import { hasMember, isVisibleTo } from '../access.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { course, member, task, taskLabel } from '../db/schema.ts'
import { growthBytes, rowBytes, type Quota, type StorageOwner } from '../quota.ts'
import { newTaskHistory, taskHistory } from '../task-history.ts'
import { idSchema, jsonBody, timeSchema } from '../validate.ts'

const fields = {
  title: z.string().trim().min(1).max(200),
  date: z.iso.date(),
  time: timeSchema.nullable(),
  leadMinutes: z.literal([...TASK_LEAD_MINUTES, NO_LEAD]).nullable(),
  done: z.boolean(),
  assigneeId: idSchema.nullable(),
  priority: z.enum(PRIORITIES),
  label: idSchema.nullable(),
  courseId: idSchema.nullable(),
  exam: z
    .object({
      duration: z.int().min(1).max(MAX_EXAM_MINUTES).nullable(),
      room: z.string().trim().max(MAX_SHORT_LENGTH),
      seat: z.string().trim().max(MAX_SHORT_LENGTH),
    })
    .nullable(),
  note: z.string().trim().max(MAX_NOTE_LENGTH),
  steps: z
    .array(z.object({ id: idSchema, title: z.string().trim().min(1).max(200), done: z.boolean() }))
    .max(MAX_STEPS),
  repeat: z.string().refine(isRepeat).nullable(),
  cancelled: z.boolean(),
}
// Mặc định chỉ đặt ở lúc tạo. Đặt trong `fields` thì mỗi lần sửa sẽ ghi đè trường không gửi lên.
const createSchema = z.object({
  ...fields,
  id: idSchema,
  organizationId: idSchema.nullable(),
  leadMinutes: fields.leadMinutes.default(null),
  priority: fields.priority.default('normal'),
  label: fields.label.default(null),
  courseId: fields.courseId.default(null),
  exam: fields.exam.default(null),
  note: fields.note.default(''),
  steps: fields.steps.default([]),
  repeat: fields.repeat.default(null),
  cancelled: fields.cancelled.default(false),
  postponedCount: z.int().min(0).max(1000).default(0),
  seriesId: idSchema.nullable().default(null),
  seriesDate: z.iso.date().nullable().default(null),
})
const updateSchema = z.object(fields).partial()
const stepSchema = z.object({ done: z.boolean() })
const splitSchema = z.object({
  date: z.iso.date(),
  /** Việc thay cho chuỗi cũ kể từ `date`, null là dừng lặp. */
  next: createSchema.nullable(),
})

const {
  userId: _userId,
  createdAt: _createdAt,
  completedAt: _completedAt,
  ...taskColumns
} = getTableColumns(task)

const ownerOf = (organizationId: string | null, userId: string): StorageOwner =>
  organizationId ? { organizationId } : { userId }

export function taskRoutes(db: Database, quota: Quota) {
  /** Chỉ giao được việc của tổ chức, và chỉ cho thành viên của chính tổ chức đó. */
  const canAssign = (assigneeId: string | null | undefined, organizationId: string | null) => {
    if (!assigneeId) return true
    return organizationId !== null && hasMember(db, organizationId, eq(member.id, assigneeId))
  }

  /**
   * Nhãn không còn, hoặc không thuộc nơi chứa việc, thì bỏ khỏi việc thay vì báo lỗi:
   * người khác trong tổ chức có thể vừa xóa nhãn đó.
   */
  const keepLabel = async (id: string | null, organizationId: string | null, userId: string) => {
    if (!id || DEFAULT_LABEL_IDS.some((item) => item === id)) return id
    const isOwned = organizationId
      ? eq(taskLabel.organizationId, organizationId)
      : eq(taskLabel.userId, userId)
    const [found] = await db
      .select({ id: taskLabel.id })
      .from(taskLabel)
      .where(and(eq(taskLabel.id, id), isOwned))
    return found?.id ?? null
  }

  /** Như nhãn: môn không còn, hoặc không phải của mình, thì bỏ khỏi việc. */
  const keepCourse = async (id: string | null, organizationId: string | null, userId: string) => {
    if (!id || organizationId) return null
    const [found] = await db
      .select({ id: course.id })
      .from(course)
      .where(and(eq(course.id, id), eq(course.userId, userId)))
    return found?.id ?? null
  }

  const findSeries = async (id: string, userId: string) => {
    const [series] = await db
      .select(taskColumns)
      .from(task)
      .where(and(eq(task.id, id), isNotNull(task.repeat), isVisibleTo(db, task, userId)))
    return series
  }

  return new Hono<AppEnv>()
    .get('/', async (c) =>
      c.json(
        await db
          .select(taskColumns)
          .from(task)
          .where(isVisibleTo(db, task, c.var.userId))
          .orderBy(task.createdAt),
      ),
    )
    .post('/', jsonBody(createSchema), async (c) => {
      const input = c.req.valid('json')
      const { userId } = c.var

      if (
        input.organizationId &&
        !(await hasMember(db, input.organizationId, eq(member.userId, userId)))
      ) {
        return c.json({ message: 'Bạn không thuộc nhóm này' }, 403)
      }
      if (!(await canAssign(input.assigneeId, input.organizationId))) {
        return c.json({ message: 'Người được giao không thuộc nhóm' }, 400)
      }
      if (input.seriesId) {
        const series = await findSeries(input.seriesId, userId)
        const matches = series?.organizationId === input.organizationId
        if (!matches || !input.seriesDate || input.repeat) {
          return c.json({ message: 'Lần lặp này không khớp với chuỗi việc' }, 400)
        }
      }

      // Lần lặp chỉ có dòng riêng khi được tick, sửa hoặc dời, nên tính là sửa việc đang có.
      await quota.requireRoom(
        ownerOf(input.organizationId, userId),
        rowBytes(input),
        input.seriesId ? 'edit' : 'new',
      )

      const label = await keepLabel(input.label, input.organizationId, userId)
      const courseId = await keepCourse(input.courseId, input.organizationId, userId)
      const [created] = await db
        .insert(task)
        .values({
          ...input,
          ...newTaskHistory(input),
          label,
          courseId,
          userId: input.organizationId ? null : userId,
        })
        .onConflictDoNothing()
        .returning(taskColumns)
      return created ? c.json(created, 201) : c.json({ message: 'Việc này đã có' }, 409)
    })
    .patch('/:id', jsonBody(updateSchema), async (c) => {
      const changes = c.req.valid('json')
      const isTarget = and(eq(task.id, c.req.param('id')), isVisibleTo(db, task, c.var.userId))

      const [current] = await db.select(taskColumns).from(task).where(isTarget)
      if (!current) return c.json({ message: 'Không tìm thấy việc' }, 404)
      if (Object.keys(changes).length === 0) return c.json(current)
      if (!(await canAssign(changes.assigneeId, current.organizationId))) {
        return c.json({ message: 'Người được giao không thuộc nhóm' }, 400)
      }
      if (changes.repeat && current.seriesId) {
        return c.json({ message: 'Lần lặp này đã thuộc một chuỗi việc' }, 400)
      }
      await quota.requireRoom(
        ownerOf(current.organizationId, c.var.userId),
        growthBytes(current, changes),
        'edit',
      )

      if (changes.label) {
        changes.label = await keepLabel(changes.label, current.organizationId, c.var.userId)
      }
      if (changes.courseId) {
        changes.courseId = await keepCourse(changes.courseId, current.organizationId, c.var.userId)
      }

      const [updated] = await db
        .update(task)
        .set({ ...changes, ...taskHistory(changes) })
        .where(isTarget)
        .returning(taskColumns)
      return updated ? c.json(updated) : c.json({ message: 'Không tìm thấy việc' }, 404)
    })
    // Nút Đã xong trên thông báo. Ở đó chỉ biết id, nên lần lặp chưa có dòng riêng thì tạo tại đây.
    .post('/:id/done', async (c) => {
      const id = c.req.param('id')
      const { userId } = c.var
      const finish = () =>
        db
          .update(task)
          .set({ done: true, ...taskHistory({ done: true }) })
          .where(and(eq(task.id, id), isVisibleTo(db, task, userId)))
          .returning({ id: task.id })
      if ((await finish()).length > 0) return c.body(null, 204)

      const [seriesId, date] = id.split('@')
      if (!z.iso.date().safeParse(date).success) return c.json({ message: 'Không tìm thấy việc' }, 404)
      const series = await findSeries(seriesId, userId)
      const occurrence =
        series && expandTasks([series], [{ from: date, to: date }]).find((item) => item.id === id)
      if (!occurrence) return c.json({ message: 'Không tìm thấy việc' }, 404)
      const row = { ...toRow(occurrence), done: true }
      await quota.requireRoom(ownerOf(row.organizationId, userId), rowBytes(row), 'edit')
      const created = await db
        .insert(task)
        .values({ ...row, ...newTaskHistory(row), userId: row.organizationId ? null : userId })
        .onConflictDoNothing()
        .returning({ id: task.id })
      // Vừa được lưu từ thiết bị khác thì chỉ cần tick.
      if (created.length === 0 && (await finish()).length === 0) {
        return c.json({ message: 'Không tìm thấy việc' }, 404)
      }
      return c.body(null, 204)
    })
    // Tick từng mục riêng, để hai người cùng tick một việc chung không đè lên nhau.
    .patch('/:id/steps/:stepId', jsonBody(stepSchema), async (c) => {
      const { done } = c.req.valid('json')
      const isTarget = and(eq(task.id, c.req.param('id')), isVisibleTo(db, task, c.var.userId))
      const updated = await db.transaction(async (tx) => {
        const [current] = await tx
          .select({ steps: task.steps })
          .from(task)
          .where(isTarget)
          .for('update')
        if (!current?.steps.some((step) => step.id === c.req.param('stepId'))) return
        const steps = current.steps.map((step) =>
          step.id === c.req.param('stepId') ? { ...step, done } : step,
        )
        const [row] = await tx.update(task).set({ steps }).where(isTarget).returning(taskColumns)
        return row
      })
      return updated ? c.json(updated) : c.json({ message: 'Không tìm thấy mục này' }, 404)
    })
    // Sửa hoặc xóa "từ lần này trở đi": cắt chuỗi cũ tại `date`, các lần trước đó giữ nguyên.
    .post('/:id/split', jsonBody(splitSchema), async (c) => {
      const { date, next } = c.req.valid('json')
      const { userId } = c.var
      const series = await findSeries(c.req.param('id'), userId)
      if (!series) return c.json({ message: 'Không tìm thấy việc lặp lại' }, 404)
      if (next && (next.organizationId !== series.organizationId || next.seriesId)) {
        return c.json({ message: 'Việc mới không khớp với chuỗi việc' }, 400)
      }
      if (!(await canAssign(next?.assigneeId, series.organizationId))) {
        return c.json({ message: 'Người được giao không thuộc nhóm' }, 400)
      }

      if (next) {
        await quota.requireRoom(ownerOf(series.organizationId, userId), rowBytes(next), 'edit')
      }

      const label = await keepLabel(next?.label ?? null, series.organizationId, userId)
      const courseId = await keepCourse(next?.courseId ?? null, series.organizationId, userId)
      await db.transaction(async (tx) => {
        const isLater = and(eq(task.seriesId, series.id), gte(task.seriesDate, date))
        if (next) {
          await tx
            .insert(task)
            .values({
              ...next,
              ...newTaskHistory(next),
              label,
              courseId,
              userId: series.organizationId ? null : userId,
            })
        }
        // Lần đã xong là lịch sử nên giữ lại. Lần đã xóa riêng chỉ cần nhớ khi chuỗi còn chạy tiếp.
        await tx
          .delete(task)
          .where(
            and(isLater, eq(task.done, false), next?.repeat ? eq(task.cancelled, false) : undefined),
          )
        if (next?.repeat) await tx.update(task).set({ seriesId: next.id }).where(isLater)

        const isSeries = eq(task.id, series.id)
        if (date <= series.date) await tx.delete(task).where(isSeries)
        else {
          await tx
            .update(task)
            .set({ repeatUntil: sql`${date}::date - 1` })
            .where(isSeries)
        }
      })
      return c.body(null, 204)
    })
    .delete('/:id', async (c) => {
      await db.delete(task).where(and(eq(task.id, c.req.param('id')), isVisibleTo(db, task, c.var.userId)))
      return c.body(null, 204)
    })
}
