import { and, count, eq, getTableColumns, ne, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  DEFAULT_LABEL_IDS,
  LABEL_COLORS,
  MAX_LABEL_NAME_LENGTH,
  MAX_LABELS,
} from '../../shared/tasks.ts'
import { hasMember, isVisibleTo } from '../access.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { member, task, taskLabel } from '../db/schema.ts'
import { idSchema, jsonBody } from '../validate.ts'

const fields = {
  name: z.string().trim().min(1).max(MAX_LABEL_NAME_LENGTH),
  color: z.enum(LABEL_COLORS),
}
const createSchema = z.object({
  ...fields,
  id: idSchema.refine((id) => !DEFAULT_LABEL_IDS.some((item) => item === id)),
  organizationId: idSchema.nullable(),
})
const updateSchema = z.object(fields)

const DUPLICATE = { message: 'Đã có nhãn tên này' }
const { userId: _userId, createdAt: _createdAt, ...labelColumns } = getTableColumns(taskLabel)

/** Nhãn của tổ chức thì mọi thành viên đều thêm, sửa, xóa được, giống như việc chung. */
export function labelRoutes(db: Database) {
  const isTarget = (id: string, userId: string) =>
    and(eq(taskLabel.id, id), isVisibleTo(db, taskLabel, userId))

  return new Hono<AppEnv>()
    .get('/', async (c) =>
      c.json(
        await db
          .select(labelColumns)
          .from(taskLabel)
          .where(isVisibleTo(db, taskLabel, c.var.userId))
          .orderBy(taskLabel.createdAt),
      ),
    )
    .post('/', jsonBody(createSchema), async (c) => {
      const input = c.req.valid('json')
      const { userId } = c.var
      const { organizationId } = input
      if (organizationId && !(await hasMember(db, organizationId, eq(member.userId, userId)))) {
        return c.json({ message: 'Bạn không thuộc tổ chức này' }, 403)
      }

      const [{ total }] = await db
        .select({ total: count() })
        .from(taskLabel)
        .where(
          organizationId
            ? eq(taskLabel.organizationId, organizationId)
            : eq(taskLabel.userId, userId),
        )
      if (total >= MAX_LABELS) {
        return c.json({ message: `Chỉ tạo được tối đa ${MAX_LABELS} nhãn` }, 400)
      }

      const [created] = await db
        .insert(taskLabel)
        .values({ ...input, userId: organizationId ? null : userId })
        .onConflictDoNothing()
        .returning(labelColumns)
      return created ? c.json(created, 201) : c.json(DUPLICATE, 409)
    })
    .patch('/:id', jsonBody(updateSchema), async (c) => {
      const input = c.req.valid('json')
      const isLabel = isTarget(c.req.param('id'), c.var.userId)
      const [current] = await db.select().from(taskLabel).where(isLabel)
      if (!current) return c.json({ message: 'Không tìm thấy nhãn' }, 404)

      const [sameName] = await db
        .select({ id: taskLabel.id })
        .from(taskLabel)
        .where(
          and(
            ne(taskLabel.id, current.id),
            sql`lower(${taskLabel.name}) = lower(${input.name})`,
            current.organizationId
              ? eq(taskLabel.organizationId, current.organizationId)
              : eq(taskLabel.userId, c.var.userId),
          ),
        )
      if (sameName) return c.json(DUPLICATE, 409)

      const [updated] = await db
        .update(taskLabel)
        .set(input)
        .where(isLabel)
        .returning(labelColumns)
      return updated ? c.json(updated) : c.json({ message: 'Không tìm thấy nhãn' }, 404)
    })
    // Việc đang gắn nhãn vẫn còn, chỉ mất nhãn.
    .delete('/:id', async (c) => {
      await db.transaction(async (tx) => {
        const [deleted] = await tx
          .delete(taskLabel)
          .where(isTarget(c.req.param('id'), c.var.userId))
          .returning({ id: taskLabel.id })
        if (deleted) await tx.update(task).set({ label: null }).where(eq(task.label, deleted.id))
      })
      return c.body(null, 204)
    })
}
