import { and, eq, ne } from 'drizzle-orm'
import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app.ts'
import type { Database } from '../db/client.ts'
import { pushSubscription } from '../db/schema.ts'
import type { PushSender } from '../push.ts'
import { jsonBody } from '../validate.ts'

/** Dịch vụ push của Chrome, Firefox, Safari và Edge. Không gửi tới địa chỉ lạ do client tự đặt. */
const PUSH_HOSTS = ['googleapis.com', 'google.com', 'mozilla.com', 'apple.com', 'windows.com']

function isPushEndpoint(value: string) {
  const url = URL.parse(value)
  if (url?.protocol !== 'https:' || url.port !== '') return false
  return PUSH_HOSTS.some((host) => url.hostname.endsWith(`.${host}`))
}

function isTimeZone(value: string) {
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: value }))
  } catch {
    return false
  }
}

const base64Url = (bytes: number) =>
  z.base64url().refine((value) => Buffer.from(value, 'base64url').length === bytes)

const subscriptionSchema = z.object({
  endpoint: z.url().max(2000).refine(isPushEndpoint),
  keys: z.object({ p256dh: base64Url(65), auth: base64Url(16) }),
  timeZone: z.string().max(64).refine(isTimeZone),
})

export function pushRoutes(db: Database, push: PushSender) {
  const isOwn = (sessionId: string) => eq(pushSubscription.sessionId, sessionId)

  return new Hono<AppEnv>()
    .get('/key', (c) => c.json({ publicKey: push.publicKey }))
    .put('/subscription', jsonBody(subscriptionSchema), async (c) => {
      const { endpoint, keys, timeZone } = c.req.valid('json')
      const { sessionId } = c.var
      const values = { endpoint, ...keys, timeZone }
      await db.transaction(async (tx) => {
        // Trình duyệt này có thể còn đăng ký từ phiên trước đã hết hạn.
        await tx
          .delete(pushSubscription)
          .where(and(eq(pushSubscription.endpoint, endpoint), ne(pushSubscription.sessionId, sessionId)))
        await tx
          .insert(pushSubscription)
          .values({ ...values, sessionId, checkedAt: new Date() })
          .onConflictDoUpdate({ target: pushSubscription.sessionId, set: values })
      })
      return c.body(null, 204)
    })
    .delete('/subscription', async (c) => {
      await db.delete(pushSubscription).where(isOwn(c.var.sessionId))
      return c.body(null, 204)
    })
    .post('/test', async (c) => {
      const [device] = await db
        .select()
        .from(pushSubscription)
        .where(isOwn(c.var.sessionId))
      const notice = {
        title: 'Nhắc việc đã bật',
        body: 'Đến khung giờ bạn chọn, thông báo sẽ hiện như thế này.',
        tag: 'reminder-test',
      }
      try {
        if (device && (await push.send(device, notice))) return c.body(null, 204)
      } catch (error) {
        console.error('Chưa gửi được thông báo thử:', error)
        return c.json({ message: 'Chưa gửi được tới dịch vụ thông báo của trình duyệt' }, 502)
      }
      if (device) await db.delete(pushSubscription).where(isOwn(c.var.sessionId))
      return c.json({ message: 'Thiết bị này chưa đăng ký nhận nhắc việc' }, 404)
    })
}
