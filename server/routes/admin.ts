import { and, eq } from 'drizzle-orm'
import { Hono, type MiddlewareHandler } from 'hono'
import { z } from 'zod'
import { getAdminStats, getUserPage } from '../admin-stats.ts'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { user } from '../db/schema.ts'
import { jsonBody } from '../validate.ts'

const usersSchema = z.object({
  search: z.string().max(200),
  /** Trang đầu là 0. */
  page: z.int().min(0).max(100_000),
})

export function adminRoutes(db: Database, adminEmail: string | null) {
  const isAdmin = async (userId: string) =>
    adminEmail !== null &&
    (await db.$count(user, and(eq(user.id, userId), eq(user.email, adminEmail)))) > 0

  const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
    if (await isAdmin(c.var.userId)) return next()
    return c.json({ message: 'Bạn không có quyền xem trang này' }, 403)
  }

  return new Hono<AppEnv>()
    .get('/', async (c) => c.json({ isAdmin: await isAdmin(c.var.userId) }))
    .get('/stats', requireAdmin, async (c) =>
      c.json(await getAdminStats(db, c.var.userId, new Date())),
    )
    // Dùng POST để email đang tìm nằm trong body, không lọt vào log đường dẫn của Render.
    .post('/users', requireAdmin, jsonBody(usersSchema), async (c) => {
      const { search, page } = c.req.valid('json')
      return c.json(await getUserPage(db, c.var.userId, search, page))
    })
}
