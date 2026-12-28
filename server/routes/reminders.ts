import { and, eq, getTableColumns, inArray } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { DEFAULT_PREFERENCES, MAX_LEAD_MINUTES } from '../../shared/reminders.ts'
import { isVisibleTo } from '../access.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { reminderPreference, reminderSlot, reminderSnooze, task } from '../db/schema.ts'
import { rowBytes, type Quota } from '../quota.ts'
import { idSchema, jsonBody, timeSchema } from '../validate.ts'

const createSchema = z.object({
  id: idSchema,
  time: timeSchema,
  days: z.array(z.int().min(0).max(6)).min(1).max(7),
  enabled: z.boolean(),
})
const updateSchema = createSchema.pick({ enabled: true })

const preferencesSchema = z.object({
  leadMinutes: z.int().min(0).max(MAX_LEAD_MINUTES).nullable(),
  dayBefore: z.boolean(),
  // App bản cũ còn mở trên máy chưa gửi trường này, thiếu thì giữ giá trị đang có.
  reviewTime: timeSchema.nullable().optional(),
})

const snoozeSchema = z.object({
  date: z.iso.date(),
  time: timeSchema,
  remindAt: z.iso.datetime().transform((value) => new Date(value)),
})

const { userId: _userId, ...slotColumns } = getTableColumns(reminderSlot)

export function reminderRoutes(db: Database, quota: Quota) {
  const isOwn = (id: string, userId: string) =>
    and(eq(reminderSlot.id, id), eq(reminderSlot.userId, userId))
  const isOwnSnooze = (taskId: string, userId: string) =>
    and(eq(reminderSnooze.taskId, taskId), eq(reminderSnooze.userId, userId))

  /** Lần lặp chưa có dòng riêng thì xét theo chuỗi của nó, phần id trước dấu @. */
  const canSee = async (taskId: string, userId: string) => {
    const ids = [taskId, taskId.split('@')[0]]
    const rows = await db
      .select({ id: task.id })
      .from(task)
      .where(and(inArray(task.id, ids), isVisibleTo(db, task, userId)))
    return rows.length > 0
  }

  return new Hono<AppEnv>()
    .get('/', async (c) =>
      c.json(
        await db
          .select(slotColumns)
          .from(reminderSlot)
          .where(eq(reminderSlot.userId, c.var.userId))
          .orderBy(reminderSlot.time),
      ),
    )
    .get('/preferences', async (c) => {
      const [saved] = await db
        .select({
          leadMinutes: reminderPreference.leadMinutes,
          dayBefore: reminderPreference.dayBefore,
          reviewTime: reminderPreference.reviewTime,
        })
        .from(reminderPreference)
        .where(eq(reminderPreference.userId, c.var.userId))
      return c.json(saved ?? DEFAULT_PREFERENCES)
    })
    .put('/preferences', jsonBody(preferencesSchema), async (c) => {
      const preferences = c.req.valid('json')
      await db
        .insert(reminderPreference)
        .values({ ...preferences, userId: c.var.userId })
        .onConflictDoUpdate({ target: reminderPreference.userId, set: preferences })
      return c.json(preferences)
    })
    .get('/snoozes', async (c) =>
      c.json(
        await db
          .select({
            id: reminderSnooze.taskId,
            date: reminderSnooze.date,
            time: reminderSnooze.time,
            remindAt: reminderSnooze.remindAt,
          })
          .from(reminderSnooze)
          .where(eq(reminderSnooze.userId, c.var.userId)),
      ),
    )
    .put('/snoozes/:id', jsonBody(snoozeSchema), async (c) => {
      const taskId = c.req.param('id')
      const { userId } = c.var
      if (!(await canSee(taskId, userId))) return c.json({ message: 'Không tìm thấy việc' }, 404)
      const snooze = c.req.valid('json')
      await quota.requireRoom({ userId }, rowBytes({ ...snooze, taskId }), 'edit')
      await db
        .insert(reminderSnooze)
        .values({ ...snooze, taskId, userId })
        .onConflictDoUpdate({ target: [reminderSnooze.userId, reminderSnooze.taskId], set: snooze })
      return c.body(null, 204)
    })
    .delete('/snoozes/:id', async (c) => {
      await db.delete(reminderSnooze).where(isOwnSnooze(c.req.param('id'), c.var.userId))
      return c.body(null, 204)
    })
    .post('/', jsonBody(createSchema), async (c) => {
      const slot = c.req.valid('json')
      const { userId } = c.var
      await quota.requireRoom({ userId }, rowBytes(slot), 'new')
      const [created] = await db
        .insert(reminderSlot)
        .values({ ...slot, userId })
        .onConflictDoNothing()
        .returning(slotColumns)
      return created ? c.json(created, 201) : c.json({ message: 'Khung giờ này đã có' }, 409)
    })
    .patch('/:id', jsonBody(updateSchema), async (c) => {
      const [updated] = await db
        .update(reminderSlot)
        .set(c.req.valid('json'))
        .where(isOwn(c.req.param('id'), c.var.userId))
        .returning(slotColumns)
      return updated ? c.json(updated) : c.json({ message: 'Không tìm thấy khung giờ' }, 404)
    })
    .delete('/:id', async (c) => {
      await db.delete(reminderSlot).where(isOwn(c.req.param('id'), c.var.userId))
      return c.body(null, 204)
    })
}
