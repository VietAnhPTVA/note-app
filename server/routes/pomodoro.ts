import { and, asc, eq, getTableColumns, gte } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  MAX_PHASE_MS,
  MAX_SESSION_BATCH,
  MAX_SESSION_MINUTES,
  PHASES,
  SESSION_HISTORY_DAYS,
} from '../../shared/pomodoro.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { focusSession } from '../db/schema.ts'
import type { PomodoroAlarms } from '../pomodoro.ts'
import { rowBytes, type Quota } from '../quota.ts'
import { idSchema, jsonBody } from '../validate.ts'

const alarmSchema = z.object({
  phase: z.enum(PHASES),
  /** Số mili giây còn lại, null là đồng hồ đang dừng. */
  remaining: z.int().min(0).max(MAX_PHASE_MS).nullable(),
})

const sessionsSchema = z
  .array(
    z.object({
      id: idSchema,
      taskId: idSchema.nullable(),
      title: z.string().max(200).nullable(),
      date: z.iso.date(),
      endedAt: z.iso.datetime().transform((value) => new Date(value)),
      minutes: z.int().min(1).max(MAX_SESSION_MINUTES),
      completed: z.boolean(),
    }),
  )
  .min(1)
  .max(MAX_SESSION_BATCH)

const { userId: _userId, ...sessionColumns } = getTableColumns(focusSession)

export function pomodoroRoutes(db: Database, alarms: PomodoroAlarms, quota: Quota) {
  return new Hono<AppEnv>()
    .get('/sessions', async (c) => {
      const since = new Date(Date.now() - SESSION_HISTORY_DAYS * 86_400_000)
      return c.json(
        await db
          .select(sessionColumns)
          .from(focusSession)
          .where(
            and(
              eq(focusSession.userId, c.var.userId),
              gte(focusSession.date, since.toISOString().slice(0, 10)),
            ),
          )
          .orderBy(asc(focusSession.endedAt)),
      )
    })
    // Mạng chập chờn hoặc nhiều tab thì app gửi lại, phiên đã có thì bỏ qua.
    .post('/sessions', jsonBody(sessionsSchema), async (c) => {
      const { userId } = c.var
      const sessions = c.req.valid('json')
      const bytes = sessions.reduce((sum, session) => sum + rowBytes(session), 0)
      await quota.requireRoom({ userId }, bytes, 'edit')
      await db
        .insert(focusSession)
        .values(sessions.map((session) => ({ ...session, userId })))
        .onConflictDoNothing()
      return c.body(null, 204)
    })
    .put('/alarm', jsonBody(alarmSchema), async (c) => {
      const { phase, remaining } = c.req.valid('json')
      const { sessionId } = c.var
      if (remaining === null) await alarms.cancel(sessionId)
      else if (!(await alarms.set(sessionId, phase, remaining))) {
        return c.json({ message: 'Thiết bị này chưa bật thông báo' }, 404)
      }
      return c.body(null, 204)
    })
}
