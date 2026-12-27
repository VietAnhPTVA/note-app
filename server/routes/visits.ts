import { sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import { getStatsDay } from '../admin-stats.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { appVisit } from '../db/schema.ts'
import { jsonBody } from '../validate.ts'

const visitSchema = z.object({ installed: z.boolean() })

export function visitRoutes(db: Database) {
  return new Hono<AppEnv>().post('/', jsonBody(visitSchema), async (c) => {
    const { installed } = c.req.valid('json')
    await db
      .insert(appVisit)
      .values({ userId: c.var.userId, date: getStatsDay(new Date()), installed })
      .onConflictDoUpdate({
        target: [appVisit.userId, appVisit.date],
        set: { installed: sql`${appVisit.installed} or excluded.installed` },
      })
    return c.body(null, 204)
  })
}
