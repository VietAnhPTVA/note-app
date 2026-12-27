import { and, desc, eq, getTableColumns } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { IDEA_STATUSES } from '../../shared/ideas.ts'
import { MAX_NOTE_LENGTH, MAX_STEPS } from '../../shared/tasks.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { idea } from '../db/schema.ts'
import { growthBytes, rowBytes, type Quota } from '../quota.ts'
import { idSchema, jsonBody } from '../validate.ts'

const fields = {
  title: z.string().trim().min(1).max(200),
  note: z.string().trim().max(MAX_NOTE_LENGTH),
  directions: z
    .array(
      z.object({
        id: idSchema,
        title: z.string().trim().min(1).max(200),
        done: z.boolean(),
        taskId: idSchema.optional(),
      }),
    )
    .max(MAX_STEPS),
  status: z.enum(IDEA_STATUSES),
}
const createSchema = z.object({
  ...fields,
  id: idSchema,
  // Giao diện gửi lên để hoàn tác xóa vẫn giữ đúng ngày ghi.
  createdAt: z.iso.datetime().transform((value) => new Date(value)),
})
const updateSchema = z
  .object(fields)
  .partial()
  .refine((changes) => Object.keys(changes).length > 0)

const { userId: _userId, ...ideaColumns } = getTableColumns(idea)

export function ideaRoutes(db: Database, quota: Quota) {
  const isOwn = (id: string, userId: string) => and(eq(idea.id, id), eq(idea.userId, userId))

  return new Hono<AppEnv>()
    .get('/', async (c) =>
      c.json(
        await db
          .select(ideaColumns)
          .from(idea)
          .where(eq(idea.userId, c.var.userId))
          .orderBy(desc(idea.createdAt)),
      ),
    )
    .post('/', jsonBody(createSchema), async (c) => {
      const input = c.req.valid('json')
      const { userId } = c.var
      await quota.requireRoom({ userId }, rowBytes(input), 'new')
      const [created] = await db
        .insert(idea)
        .values({ ...input, userId })
        .onConflictDoNothing()
        .returning(ideaColumns)
      return created ? c.json(created, 201) : c.json({ message: 'Ý tưởng này đã có' }, 409)
    })
    .patch('/:id', jsonBody(updateSchema), async (c) => {
      const changes = c.req.valid('json')
      const { userId } = c.var
      const isTarget = isOwn(c.req.param('id'), userId)
      const [current] = await db.select(ideaColumns).from(idea).where(isTarget)
      if (!current) return c.json({ message: 'Không tìm thấy ý tưởng' }, 404)
      await quota.requireRoom({ userId }, growthBytes(current, changes), 'edit')
      const [updated] = await db
        .update(idea)
        .set(changes)
        .where(isTarget)
        .returning(ideaColumns)
      return updated ? c.json(updated) : c.json({ message: 'Không tìm thấy ý tưởng' }, 404)
    })
    .delete('/:id', async (c) => {
      await db.delete(idea).where(isOwn(c.req.param('id'), c.var.userId))
      return c.body(null, 204)
    })
}
