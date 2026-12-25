import { and, eq, getTableColumns } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { reminderSlot } from '../db/schema.ts'
import { idSchema, jsonBody, timeSchema } from '../validate.ts'

const createSchema = z.object({
  id: idSchema,
  time: timeSchema,
  days: z.array(z.int().min(0).max(6)).min(1).max(7),
  enabled: z.boolean(),
})
const updateSchema = createSchema.pick({ enabled: true })

const { userId: _userId, ...slotColumns } = getTableColumns(reminderSlot)

export function reminderRoutes(db: Database) {
  const isOwn = (id: string, userId: string) =>
    and(eq(reminderSlot.id, id), eq(reminderSlot.userId, userId))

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
    .post('/', jsonBody(createSchema), async (c) => {
      const [created] = await db
        .insert(reminderSlot)
        .values({ ...c.req.valid('json'), userId: c.var.userId })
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
