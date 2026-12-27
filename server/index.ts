import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { createApp } from './app.ts'
import { createAuth } from './auth.ts'
import { openDatabase, openLocalDatabase } from './db/client.ts'
import { createGoogleClient } from './google/client.ts'
import { createCalendarSync } from './google/sync.ts'
import { createScriptMailer, createSmtpMailer, printMail } from './mail.ts'
import { staticPages } from './pages.ts'
import { startPomodoroAlarms } from './pomodoro.ts'
import { createPushSender, readLocalVapidKeys } from './push.ts'
import { startReminders } from './reminders.ts'
import { securityHeaders } from './security.ts'
import { DEFAULT_LIMITS } from './storage.ts'

const CALENDAR_SYNC_MS = 60_000
/** Bản build của giao diện. */
const PAGES_DIR = './dist'

const { DATABASE_URL, DATABASE_CA, BETTER_AUTH_SECRET, PORT, NODE_ENV } = process.env
// Render tự đặt RENDER_EXTERNAL_URL là địa chỉ onrender.com của app.
const APP_URL = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL
const { MAIL_SCRIPT_URL, MAIL_SCRIPT_KEY } = process.env
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM } = process.env
const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env
const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env
const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.trim().toLowerCase() || null
/** Nơi lưu dữ liệu khi không có DATABASE_URL. */
const DATA_DIR = process.env.DATA_DIR || '.data'
const mailFrom = MAIL_FROM || SMTP_USER

if (NODE_ENV === 'production' && !(DATABASE_URL && BETTER_AUTH_SECRET && APP_URL)) {
  throw new Error('Cần đặt DATABASE_URL, BETTER_AUTH_SECRET và APP_URL khi chạy production')
}
if (NODE_ENV === 'production' && !(MAIL_SCRIPT_URL || SMTP_HOST)) {
  console.warn('Gửi email: chưa đặt MAIL_SCRIPT_URL hoặc SMTP_HOST, link đặt lại mật khẩu và góp ý chỉ in ra log này')
}
if (NODE_ENV === 'production' && !(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY)) {
  throw new Error('Cần đặt VAPID_PUBLIC_KEY và VAPID_PRIVATE_KEY khi chạy production')
}
if (SMTP_HOST && !mailFrom) throw new Error('Cần đặt MAIL_FROM hoặc SMTP_USER để gửi email')

const mailer = MAIL_SCRIPT_URL
  ? createScriptMailer({ url: MAIL_SCRIPT_URL, key: MAIL_SCRIPT_KEY ?? '' })
  : SMTP_HOST && mailFrom
    ? createSmtpMailer({
        host: SMTP_HOST,
        port: Number(SMTP_PORT) || 465,
        user: SMTP_USER,
        password: SMTP_PASSWORD,
        from: mailFrom,
      })
    : null
mailer?.verify().then(
  () => console.log('Gửi email: đã kết nối'),
  (error) => console.error('Gửi email: chưa kết nối được.', error.message),
)

const sendMail = mailer?.send ?? printMail

const appUrl = APP_URL || 'http://localhost:5173'
const { db, close } = DATABASE_URL
  ? await openDatabase(DATABASE_URL, DATABASE_CA)
  : await openLocalDatabase(`${DATA_DIR}/postgres`)
const auth = createAuth(db, {
  appUrl,
  secret: BETTER_AUTH_SECRET || undefined,
  sendMail,
  adminEmail: ADMIN_EMAIL,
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
    : readLocalVapidKeys(`${DATA_DIR}/vapid.json`),
  appUrl,
)
const pomodoro = startPomodoroAlarms(db, push)
const api = createApp(
  db,
  auth,
  appUrl,
  push,
  pomodoro.alarms,
  sendMail,
  DEFAULT_LIMITS,
  calendarSync,
  ADMIN_EMAIL,
)
const stopReminders = startReminders(db, push)

// Lúc dev thì Vite phục vụ giao diện và chuyển /api sang đây.
const app = new Hono()
  .use(securityHeaders(PAGES_DIR))
  .route('/', api)
  .route('/', staticPages(PAGES_DIR))

const server = serve({ fetch: app.fetch, port: Number(PORT) || 8787 }, ({ port }) =>
  console.log(`API chạy ở http://localhost:${port}`),
)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close()
    // Chờ gửi nốt lời nhắc đang dở, không thì nó mất vì đã ghi là gửi rồi.
    void Promise.all([stopReminders(), pomodoro.stop()])
      .then(close)
      .finally(() => process.exit(0))
  })
}
