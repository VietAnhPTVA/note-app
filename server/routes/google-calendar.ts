import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { z } from 'zod'
import type { ConnectResult, GoogleCalendarStatus } from '../../shared/google-calendar.ts'
import type { AppEnv } from '../app.ts'
import type { CalendarSync } from '../google/sync.ts'
import { jsonBody } from '../validate.ts'

const COOKIE = 'note_google_connect'
const COOKIE_PATH = '/api/google-calendar'

const isTimeZone = (timeZone: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone }))
  } catch {
    return false
  }
}
const connectSchema = z.object({ timeZone: z.string().min(1).max(64).refine(isTimeZone) })

/** Giữ trong cookie suốt lúc người dùng ở trang của Google. */
const pendingSchema = z.object({
  state: z.string(),
  codeVerifier: z.string(),
  timeZone: z.string(),
  userId: z.string(),
})

const readPending = (cookie: string | undefined) => {
  try {
    return pendingSchema.safeParse(JSON.parse(cookie ?? '')).data
  } catch {
    return undefined
  }
}

const isEqual = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

const NOT_CONFIGURED: GoogleCalendarStatus = {
  configured: false,
  connected: false,
  email: null,
  syncedAt: null,
  error: null,
  unsupported: [],
}

export function googleCalendarRoutes(sync: CalendarSync | null, appUrl: string) {
  const app = new Hono<AppEnv>()
  if (!sync) {
    return app
      .get('/', (c) => c.json(NOT_CONFIGURED))
      .all('*', (c) => c.json({ message: 'Máy chủ chưa cài Google Calendar' }, 503))
  }

  return app
    .get('/', async (c) => c.json(await sync.status(c.var.userId)))
    .post('/connect', jsonBody(connectSchema), (c) => {
      const state = randomBytes(32).toString('base64url')
      const codeVerifier = randomBytes(32).toString('base64url')
      const { timeZone } = c.req.valid('json')
      setCookie(c, COOKIE, JSON.stringify({ state, codeVerifier, timeZone, userId: c.var.userId }), {
        httpOnly: true,
        // Lax để cookie vẫn được gửi khi Google chuyển người dùng về.
        sameSite: 'Lax',
        secure: appUrl.startsWith('https:'),
        path: COOKIE_PATH,
        maxAge: 10 * 60,
      })
      const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url')
      return c.json({ url: sync.authUrl(state, codeChallenge) })
    })
    .get('/callback', async (c) => {
      const { code, state = '', error } = c.req.query()
      const pending = readPending(getCookie(c, COOKIE))
      deleteCookie(c, COOKIE, { path: COOKIE_PATH })
      const finish = (result: ConnectResult) => c.redirect(new URL(`/?google=${result}`, appUrl).href)

      // Sai state là link do người khác tạo ra, hoặc đã đổi tài khoản giữa chừng.
      if (!pending || pending.userId !== c.var.userId || !isEqual(pending.state, state)) {
        return finish('failed')
      }
      if (error || !code) return finish(error === 'access_denied' ? 'denied' : 'failed')
      try {
        const connected = await sync.connect(c.var.userId, { code, ...pending })
        if (!connected) return finish('denied')
      } catch (reason) {
        console.error('Chưa kết nối được Google Calendar:', reason)
        return finish('failed')
      }
      // Không chờ: lần đầu có thể phải đưa lên hàng trăm việc.
      void sync.sync(c.var.userId)
      return finish('connected')
    })
    .post('/sync', async (c) => {
      await sync.sync(c.var.userId)
      return c.json(await sync.status(c.var.userId))
    })
    .delete('/', async (c) => {
      await sync.disconnect(c.var.userId)
      return c.json(await sync.status(c.var.userId))
    })
}
