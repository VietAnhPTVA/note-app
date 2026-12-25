import { Hono } from 'hono'
import { csrf } from 'hono/csrf'
import type { Auth } from './auth.ts'
import type { Database } from './db/client.ts'
import { organizationRoutes } from './routes/organizations.ts'
import { reminderRoutes } from './routes/reminders.ts'
import { taskRoutes } from './routes/tasks.ts'

export interface AppEnv {
  Variables: { userId: string }
}

export function createApp(db: Database, auth: Auth, appUrl: string) {
  const app = new Hono<AppEnv>()

  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))

  app.use('/api/*', csrf({ origin: new URL(appUrl).origin }), async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) return c.json({ message: 'Bạn cần đăng nhập' }, 401)
    c.set('userId', session.user.id)
    await next()
  })

  app.route('/api/tasks', taskRoutes(db))
  app.route('/api/reminders', reminderRoutes(db))
  app.route('/api/organizations', organizationRoutes(db))

  app.onError((error, c) => {
    if ('getResponse' in error) return error.getResponse()
    console.error(error)
    return c.json({ message: 'Máy chủ gặp lỗi' }, 500)
  })

  return app
}
