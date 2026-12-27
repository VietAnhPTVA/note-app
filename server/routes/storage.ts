import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { hasMember } from '../access.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { member } from '../db/schema.ts'
import type { Quota } from '../quota.ts'

export function storageRoutes(db: Database, quota: Quota) {
  return new Hono<AppEnv>()
    .get('/', async (c) => c.json(await quota.getUsage({ userId: c.var.userId })))
    .get('/organizations/:id', async (c) => {
      const organizationId = c.req.param('id')
      if (!(await hasMember(db, organizationId, eq(member.userId, c.var.userId)))) {
        return c.json({ message: 'Bạn không thuộc nhóm này' }, 403)
      }
      return c.json(await quota.getUsage({ organizationId }))
    })
}
