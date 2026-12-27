import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { csrf } from 'hono/csrf'
import type { Auth } from './auth.ts'
import type { Database } from './db/client.ts'
import type { CalendarSync } from './google/sync.ts'
import type { SendMail } from './mail.ts'
import type { PomodoroAlarms } from './pomodoro.ts'
import type { PushSender } from './push.ts'
import { createQuota } from './quota.ts'
import { accountRoutes } from './routes/account.ts'
import { adminRoutes } from './routes/admin.ts'
import { courseRoutes } from './routes/courses.ts'
import { dayNoteRoutes } from './routes/day-notes.ts'
import { feedbackRoutes } from './routes/feedback.ts'
import { googleCalendarRoutes } from './routes/google-calendar.ts'
import { ideaRoutes } from './routes/ideas.ts'
import { labelRoutes } from './routes/labels.ts'
import { organizationFileRoutes } from './routes/organization-files.ts'
import { organizationLinkRoutes } from './routes/organization-links.ts'
import { organizationTemplateRoutes } from './routes/organization-templates.ts'
import { organizationRoutes } from './routes/organizations.ts'
import { pomodoroRoutes } from './routes/pomodoro.ts'
import { pushRoutes } from './routes/push.ts'
import { reminderRoutes } from './routes/reminders.ts'
import { storageRoutes } from './routes/storage.ts'
import { taskRoutes } from './routes/tasks.ts'
import { vaultRoutes } from './routes/vault.ts'
import { visitRoutes } from './routes/visits.ts'
import { DEFAULT_LIMITS, type StorageLimits } from './storage.ts'

/** Dư cho dữ liệu JSON lớn nhất app gửi lên. File đi qua `uploadLimit` riêng. */
const MAX_JSON_BYTES = 1024 * 1024
const UPLOAD_PATHS = ['/api/organization-files', '/api/vault/files']

export interface AppEnv {
  Variables: { userId: string; sessionId: string }
}

export function createApp(
  db: Database,
  auth: Auth,
  appUrl: string,
  push: PushSender,
  pomodoroAlarms: PomodoroAlarms,
  sendMail: SendMail,
  limits: StorageLimits = DEFAULT_LIMITS,
  /** Null là máy chủ chưa cài Google Calendar. */
  calendarSync: CalendarSync | null = null,
  /** Email của tài khoản xem được trang thống kê, null là không ai xem được. */
  adminEmail: string | null = null,
) {
  const app = new Hono<AppEnv>()
  const quota = createQuota(db, limits)

  // Chặn trước cả bước đăng nhập, không thì người lạ gửi dữ liệu thật lớn là máy chủ hết bộ nhớ.
  const jsonLimit = bodyLimit({
    maxSize: MAX_JSON_BYTES,
    onError: (c) => c.json({ message: 'Dữ liệu gửi lên quá lớn' }, 413),
  })
  app.use('/api/*', (c, next) => (UPLOAD_PATHS.includes(c.req.path) ? next() : jsonLimit(c, next)))

  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))

  app.use('/api/*', csrf({ origin: new URL(appUrl).origin }), async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) return c.json({ message: 'Bạn cần đăng nhập' }, 401)
    c.set('userId', session.user.id)
    c.set('sessionId', session.session.id)
    await next()
  })

  app.use('/api/tasks/*', async (c, next) => {
    await next()
    if (c.req.method !== 'GET' && c.res.ok) calendarSync?.schedule(c.var.userId)
  })

  app.route('/api/account', accountRoutes(db, auth, calendarSync))
  app.route('/api/admin', adminRoutes(db, adminEmail))
  app.route('/api/tasks', taskRoutes(db, quota))
  app.route('/api/labels', labelRoutes(db))
  app.route('/api/courses', courseRoutes(db))
  app.route('/api/day-notes', dayNoteRoutes(db, quota))
  app.route('/api/feedback', feedbackRoutes(db, sendMail))
  app.route('/api/ideas', ideaRoutes(db, quota))
  app.route('/api/reminders', reminderRoutes(db, quota))
  app.route('/api/pomodoro', pomodoroRoutes(db, pomodoroAlarms, quota))
  app.route('/api/push', pushRoutes(db, push))
  app.route('/api/organizations', organizationRoutes(db))
  app.route('/api/organization-links', organizationLinkRoutes(db))
  app.route('/api/organization-templates', organizationTemplateRoutes(db))
  app.route('/api/organization-files', organizationFileRoutes(db, limits, quota))
  app.route('/api/google-calendar', googleCalendarRoutes(calendarSync, appUrl))
  app.route('/api/vault', vaultRoutes(db, limits, quota))
  app.route('/api/storage', storageRoutes(db, quota))
  app.route('/api/visits', visitRoutes(db))

  app.onError((error, c) => {
    if ('getResponse' in error) return error.getResponse()
    console.error(error)
    return c.json({ message: 'Máy chủ gặp lỗi' }, 500)
  })

  return app
}
