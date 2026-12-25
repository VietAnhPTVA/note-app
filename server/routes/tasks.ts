import { and, eq, getTableColumns, inArray, or } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { member, task } from '../db/schema.ts'
import { idSchema, jsonBody, timeSchema } from '../validate.ts'

const fields = {
  title: z.string().trim().min(1).max(200),
  date: z.iso.date(),
  time: timeSchema.nullable(),
  done: z.boolean(),
  assigneeId: idSchema.nullable(),
}
const createSchema = z.object({ ...fields, id: idSchema, organizationId: idSchema.nullable() })
const updateSchema = z.object(fields).partial()

const { userId: _userId, createdAt: _createdAt, ...taskColumns } = getTableColumns(task)

export function taskRoutes(db: Database) {
  const isVisibleTo = (userId: string) =>
    or(
      eq(task.userId, userId),
      inArray(
        task.organizationId,
        db.select({ id: member.organizationId }).from(member).where(eq(member.userId, userId)),
      ),
    )

  const isMember = async (organizationId: string, condition: ReturnType<typeof eq>) => {
    const rows = await db
      .select({ id: member.id })
      .from(member)
      .where(and(eq(member.organizationId, organizationId), condition))
    return rows.length > 0
  }

  /** Chỉ giao được việc của tổ chức, và chỉ cho thành viên của chính tổ chức đó. */
  const canAssign = (assigneeId: string | null | undefined, organizationId: string | null) => {
    if (!assigneeId) return true
    return organizationId !== null && isMember(organizationId, eq(member.id, assigneeId))
  }

  return new Hono<AppEnv>()
    .get('/', async (c) =>
      c.json(
        await db
          .select(taskColumns)
          .from(task)
          .where(isVisibleTo(c.var.userId))
          .orderBy(task.createdAt),
      ),
    )
    .post('/', jsonBody(createSchema), async (c) => {
      const input = c.req.valid('json')
      const { userId } = c.var

      if (
        input.organizationId &&
        !(await isMember(input.organizationId, eq(member.userId, userId)))
      ) {
        return c.json({ message: 'Bạn không thuộc tổ chức này' }, 403)
      }
      if (!(await canAssign(input.assigneeId, input.organizationId))) {
        return c.json({ message: 'Người được giao không thuộc tổ chức' }, 400)
      }

      const [created] = await db
        .insert(task)
        .values({ ...input, userId: input.organizationId ? null : userId })
        .onConflictDoNothing()
        .returning(taskColumns)
      return created ? c.json(created, 201) : c.json({ message: 'Việc này đã có' }, 409)
    })
    .patch('/:id', jsonBody(updateSchema), async (c) => {
      const changes = c.req.valid('json')
      const isTarget = and(eq(task.id, c.req.param('id')), isVisibleTo(c.var.userId))

      const [current] = await db.select(taskColumns).from(task).where(isTarget)
      if (!current) return c.json({ message: 'Không tìm thấy việc' }, 404)
      if (Object.keys(changes).length === 0) return c.json(current)
      if (!(await canAssign(changes.assigneeId, current.organizationId))) {
        return c.json({ message: 'Người được giao không thuộc tổ chức' }, 400)
      }

      const [updated] = await db.update(task).set(changes).where(isTarget).returning(taskColumns)
      return updated ? c.json(updated) : c.json({ message: 'Không tìm thấy việc' }, 404)
    })
    .delete('/:id', async (c) => {
      await db.delete(task).where(and(eq(task.id, c.req.param('id')), isVisibleTo(c.var.userId)))
      return c.body(null, 204)
    })
}
