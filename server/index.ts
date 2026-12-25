import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { createAuth } from './auth.ts'
import { openDatabase, openLocalDatabase } from './db/client.ts'
import { createGoogleClient } from './google/client.ts'
import { createCalendarSync } from './google/sync.ts'
import { createSmtpMailer, printMail } from './mail.ts'
import { staticPages } from './pages.ts'
import { createPushSender, readLocalVapidKeys } from './push.ts'
import { startReminders } from './reminders.ts'
import { DEFAULT_LIMITS } from './storage.ts'

const CALENDAR_SYNC_MS = 60_000

const { DATABASE_URL, DATABASE_CA, BETTER_AUTH_SECRET, PORT, NODE_ENV } = process.env
// Render tự đặt RENDER_EXTERNAL_URL là địa chỉ onrender.com của app.
const APP_URL = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM } = process.env
const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env
const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env
const mailFrom = MAIL_FROM || SMTP_USER

if (NODE_ENV === 'production' && !(DATABASE_URL && BETTER_AUTH_SECRET && APP_URL)) {
  throw new Error('Cần đặt DATABASE_URL, BETTER_AUTH_SECRET và APP_URL khi chạy production')
}
if (NODE_ENV === 'production' && !SMTP_HOST) {
  console.warn('Gửi email: chưa đặt SMTP_HOST, link đặt lại mật khẩu chỉ in ra log này')
}
if (NODE_ENV === 'production' && !(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY)) {
  throw new Error('Cần đặt VAPID_PUBLIC_KEY và VAPID_PRIVATE_KEY khi chạy production')
}
if (SMTP_HOST && !mailFrom) throw new Error('Cần đặt MAIL_FROM hoặc SMTP_USER để gửi email')

const smtp =
  SMTP_HOST && mailFrom
    ? createSmtpMailer({
        host: SMTP_HOST,
        port: Number(SMTP_PORT) || 465,
        user: SMTP_USER,
        password: SMTP_PASSWORD,
        from: mailFrom,
      })
    : null
smtp?.verify().then(
  () => console.log('Gửi email: đã kết nối SMTP'),
  (error) => console.error('Gửi email: chưa kết nối được SMTP.', error.message),
)

const appUrl = APP_URL || 'http://localhost:5173'
const { db, close } = DATABASE_URL
  ? await openDatabase(DATABASE_URL, DATABASE_CA)
  : await openLocalDatabase('.data/postgres')
const auth = createAuth(db, {
  appUrl,
  secret: BETTER_AUTH_SECRET || undefined,
  sendMail: smtp?.send ?? printMail,
})
const calendarSync =
  GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
    ? createCalendarSync(
        db,
        createGoogleClient({
          clientId: GOOGLE_CLIENT_ID,
          clientSecret: GOOGLE_CLIENT_SECRET,
          redirectUri: new URL('/api/google-calendar/callback', appUrl).href,
        }),
        // Production bắt buộc có BETTER_AUTH_SECRET. Lúc dev thì token chỉ nằm trong .data trên máy.
        BETTER_AUTH_SECRET || 'note-dev',
      )
    : null
// Google chỉ báo thay đổi tới địa chỉ https công khai, nên hỏi định kỳ để chạy được cả ở máy cá nhân.
if (calendarSync) setInterval(() => void calendarSync.syncAll(), CALENDAR_SYNC_MS)

const push = createPushSender(
  VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY
    ? { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY }
    : readLocalVapidKeys('.data/vapid.json'),
  appUrl,
)
const app = createApp(db, auth, appUrl, push, DEFAULT_LIMITS, calendarSync)
const stopReminders = startReminders(db, push)

// Bản build của giao diện. Lúc dev thì Vite phục vụ giao diện và chuyển /api sang đây.
app.route('/', staticPages('./dist'))

const server = serve({ fetch: app.fetch, port: Number(PORT) || 8787 }, ({ port }) =>
  console.log(`API chạy ở http://localhost:${port}`),
)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close()
    // Chờ gửi nốt lời nhắc đang dở, không thì nó mất vì đã ghi là gửi rồi.
    void stopReminders()
      .then(close)
      .finally(() => process.exit(0))
  })
}
