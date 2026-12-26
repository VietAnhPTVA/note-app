import { Hono } from 'hono'
import { z } from 'zod'
import { MAX_PHASE_MS, PHASES } from '../../shared/pomodoro.ts'
import type { AppEnv } from '../app.ts'
import type { PomodoroAlarms } from '../pomodoro.ts'
import { jsonBody } from '../validate.ts'

const alarmSchema = z.object({
  phase: z.enum(PHASES),
  /** Số mili giây còn lại, null là đồng hồ đang dừng. */
  remaining: z.int().min(0).max(MAX_PHASE_MS).nullable(),
})

export function pomodoroRoutes(alarms: PomodoroAlarms) {
  return new Hono<AppEnv>().put('/alarm', jsonBody(alarmSchema), async (c) => {
    const { phase, remaining } = c.req.valid('json')
    const { sessionId } = c.var
    if (remaining === null) await alarms.cancel(sessionId)
    else if (!(await alarms.set(sessionId, phase, remaining))) {
      return c.json({ message: 'Thiết bị này chưa bật thông báo' }, 404)
    }
    return c.body(null, 204)
  })
}
