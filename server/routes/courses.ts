import { and, count, eq, getTableColumns } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  MAX_COURSE_NAME_LENGTH,
  MAX_COURSES,
  MAX_SESSIONS,
  MAX_SHORT_LENGTH,
  MAX_SKIPPED,
} from '../../shared/courses.ts'
import { LABEL_COLORS } from '../../shared/tasks.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { course } from '../db/schema.ts'
import { idSchema, jsonBody, timeSchema } from '../validate.ts'

const shortText = z.string().trim().max(MAX_SHORT_LENGTH)
const fields = {
  name: z.string().trim().min(1).max(MAX_COURSE_NAME_LENGTH),
  code: shortText,
  teacher: shortText,
  color: z.enum(LABEL_COLORS),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  sessions: z
    .array(
      z
        .object({
          id: idSchema,
          day: z.int().min(0).max(6),
          start: timeSchema,
          end: timeSchema,
          room: shortText,
        })
        .refine(({ start, end }) => start < end),
    )
    .max(MAX_SESSIONS),
  skipped: z.array(z.object({ sessionId: idSchema, date: z.iso.date() })).max(MAX_SKIPPED),
}
const createSchema = z
  .object({ ...fields, id: idSchema })
  .refine(({ startDate, endDate }) => startDate <= endDate)
const updateSchema = z
  .object(fields)
  .partial()
  .refine((changes) => Object.keys(changes).length > 0)

const { userId: _userId, createdAt: _createdAt, ...courseColumns } = getTableColumns(course)

export function courseRoutes(db: Database) {
  const isOwn = (id: string, userId: string) => and(eq(course.id, id), eq(course.userId, userId))

  return new Hono<AppEnv>()
    .get('/', async (c) =>
      c.json(
        await db
          .select(courseColumns)
          .from(course)
          .where(eq(course.userId, c.var.userId))
          .orderBy(course.createdAt),
      ),
    )
    .post('/', jsonBody(createSchema), async (c) => {
      const { userId } = c.var
      const [{ total }] = await db
        .select({ total: count() })
        .from(course)
        .where(eq(course.userId, userId))
      if (total >= MAX_COURSES) {
        return c.json({ message: `Chỉ tạo được tối đa ${MAX_COURSES} môn` }, 400)
      }
      const [created] = await db
        .insert(course)
        .values({ ...c.req.valid('json'), userId })
        .onConflictDoNothing()
        .returning(courseColumns)
      return created ? c.json(created, 201) : c.json({ message: 'Môn này đã có' }, 409)
    })
    .patch('/:id', jsonBody(updateSchema), async (c) => {
      const changes = c.req.valid('json')
      const isTarget = isOwn(c.req.param('id'), c.var.userId)
      const [current] = await db.select(courseColumns).from(course).where(isTarget)
      if (!current) return c.json({ message: 'Không tìm thấy môn học' }, 404)
      const next = { ...current, ...changes }
      if (next.startDate > next.endDate) {
        return c.json({ message: 'Ngày kết thúc phải sau ngày bắt đầu' }, 400)
      }
      const [updated] = await db.update(course).set(changes).where(isTarget).returning(courseColumns)
      return updated ? c.json(updated) : c.json({ message: 'Không tìm thấy môn học' }, 404)
    })
    .delete('/:id', async (c) => {
      await db.delete(course).where(isOwn(c.req.param('id'), c.var.userId))
      return c.body(null, 204)
    })
}
