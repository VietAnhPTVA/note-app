import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { validator } from 'hono/validator'
import { z } from 'zod'
import { MAX_NOTE_LENGTH } from '../../shared/tasks.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { dayNote } from '../db/schema.ts'
import { growthBytes, rowBytes, type Quota } from '../quota.ts'
import { jsonBody } from '../validate.ts'

const noteSchema = z.object({ content: z.string().max(MAX_NOTE_LENGTH) })

const dateParam = validator('param', (value, c) => {
  const date = z.iso.date().safeParse(value.date)
  return date.success ? { date: date.data } : c.json({ message: 'Ngày chưa hợp lệ' }, 400)
})

export function dayNoteRoutes(db: Database, quota: Quota) {
  const isOwn = (userId: string, date: string) =>
    and(eq(dayNote.userId, userId), eq(dayNote.date, date))

  return new Hono<AppEnv>()
    .get('/:date', dateParam, async (c) => {
      const [note] = await db
        .select({ content: dayNote.content })
        .from(dayNote)
        .where(isOwn(c.var.userId, c.req.valid('param').date))
      return c.json(note ?? { content: '' })
    })
    .put('/:date', dateParam, jsonBody(noteSchema), async (c) => {
      const { userId } = c.var
      const { date } = c.req.valid('param')
      const { content } = c.req.valid('json')
      if (content.trim()) {
        const [current] = await db
          .select({ content: dayNote.content })
          .from(dayNote)
          .where(isOwn(userId, date))
        const bytes = current ? growthBytes(current, { content }) : rowBytes({ date, content })
        await quota.requireRoom({ userId }, bytes, current ? 'edit' : 'new')
        await db
          .insert(dayNote)
          .values({ userId, date, content })
          .onConflictDoUpdate({ target: [dayNote.userId, dayNote.date], set: { content } })
      } else {
        await db.delete(dayNote).where(isOwn(userId, date))
      }
      return c.json({ content })
    })
}
