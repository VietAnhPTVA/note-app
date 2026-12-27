import { and, eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { getAdminStats } from '../admin-stats.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { user } from '../db/schema.ts'

export function adminRoutes(db: Database, adminEmail: string | null) {
  const isAdmin = async (userId: string) =>
    adminEmail !== null &&
    (await db.$count(user, and(eq(user.id, userId), eq(user.email, adminEmail)))) > 0

  return new Hono<AppEnv>()
    .get('/', async (c) => c.json({ isAdmin: await isAdmin(c.var.userId) }))
    .get('/stats', async (c) => {
      const { userId } = c.var
      if (!(await isAdmin(userId))) return c.json({ message: 'Bạn không có quyền xem trang này' }, 403)
      return c.json(await getAdminStats(db, userId, new Date()))
    })
}
